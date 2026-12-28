import { Assignment, Submission } from '../models/Assignment.js';
import { Project } from '../models/Project.js';
import { LabRecord } from '../models/LabRecord.js';
import { Resource } from '../models/Resource.js';
import { QuestionPaper } from '../models/QuestionPaper.js';
import { TimetableEntry } from '../models/TimetableEntry.js';
import { Notification } from '../models/Note.js';
import { AppError } from '../middleware/errorHandler.js';
import { sendNotificationToUser } from '../services/socketService.js';
import { notifyApprovedUsers } from '../services/notificationService.js';
import { extractTimetableFromImageBuffer, normalizeTimetableEntries } from '../services/timetableParserService.js';
import { GoogleDriveService } from '../services/googleDriveService.js';
import { User } from '../models/User.js';

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(String(value || '').trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    catch {
        return false;
    }
};
const isOwnerOrAdmin = (ownerId, user) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return Boolean(ownerId && ownerId.toString() === user._id.toString());
};
// --- ASSIGNMENTS ---
export const getAssignments = async (req, res, next) => {
    try {
        const assignments = await Assignment.find().sort({ dueDate: 1 }).populate('createdBy', 'name rollNumber email');
        // Fetch all submissions so all students can see and download shared files
        const allSubmissions = await Submission.find().populate('student', 'name rollNumber email avatar').sort({ submissionDate: -1 });
        const subByAssignment = new Map();
        allSubmissions.forEach((s) => {
            const aId = s.assignment.toString();
            if (!subByAssignment.has(aId)) subByAssignment.set(aId, []);
            subByAssignment.get(aId).push(s);
        });

        const currentUserId = req.user?._id?.toString();
        const enriched = assignments.map((a) => {
            const doc = a.toObject();
            const subs = subByAssignment.get(a._id.toString()) || [];
            const completedIds = Array.isArray(doc.completedBy)
                ? doc.completedBy.map((id) => id.toString())
                : [];
            doc.isCompleted = Boolean(currentUserId && completedIds.includes(currentUserId));
            delete doc.completedBy;
            doc.submissions = subs;
            doc.userSubmission = subs.find((s) => s.student?._id?.toString() === currentUserId) || null;
            return doc;
        });
        res.status(200).json({ success: true, count: assignments.length, assignments: enriched });
    }
    catch (err) {
        next(err);
    }
};
export const createAssignment = async (req, res, next) => {
    try {
        const { title, description, subject, subjectCode, dueDate, maxMarks, type, attachments, initialFile } = req.body;
        if (!title || !description || !subject) {
            return next(new AppError('Title, description, and subject are required.', 400));
        }
        const normalizeAttachment = (file, defaultNotes = '') => {
            const lowerName = (file.fileName || '').toLowerCase();
            const lowerMime = (file.mimeType || '').toLowerCase();
            let detectedType = file.fileType || '';
            if (!detectedType) {
                if (lowerName.endsWith('.ppt') || lowerName.endsWith('.pptx')) detectedType = 'ppt';
                else if (lowerName.endsWith('.pdf')) detectedType = 'pdf';
                else if (lowerName.endsWith('.zip') || lowerName.endsWith('.rar')) detectedType = 'zip';
                else if (lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) detectedType = 'doc';
                else if (lowerMime.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/.test(lowerName)) detectedType = 'image';
                else detectedType = 'drive';
            }
            return {
                fileName: file.fileName,
                fileUrl: file.fileUrl,
                downloadUrl: file.downloadUrl || '',
                fileType: detectedType,
                driveFileId: file.driveFileId || '',
                fileSize: file.fileSize || 0,
                mimeType: file.mimeType || '',
                notes: file.notes || defaultNotes,
                uploadedBy: req.user._id,
                uploaderName: req.user.name,
                uploaderRollNumber: req.user.rollNumber,
                uploadedAt: new Date(),
            };
        };
        const initialAttachments = Array.isArray(attachments)
            ? attachments
                .filter((att) => att && att.fileName && att.fileUrl)
                .map((att) => {
                    if (att.fileType === 'link' && !isValidHttpUrl(att.fileUrl)) {
                        throw new AppError('Only valid http:// and https:// links are allowed.', 400);
                    }
                    return normalizeAttachment(att);
                })
            : [];
        if (initialFile && initialFile.fileName && initialFile.fileUrl) {
            initialAttachments.push(
                normalizeAttachment(initialFile, 'Original coursework question / reference material')
            );
        }
        const parsedMaxMarks =
            maxMarks === '' || maxMarks === null || maxMarks === undefined
                ? null
                : Number(maxMarks);
        const assignment = await Assignment.create({
            title,
            description,
            subject,
            subjectCode: subjectCode || '',
            dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            maxMarks: Number.isFinite(parsedMaxMarks) && parsedMaxMarks >= 0 ? parsedMaxMarks : null,
            type: type || 'assignment',
            attachments: initialAttachments,
            createdBy: req.user._id,
            creatorName: req.user.name,
            creatorRollNumber: req.user.rollNumber,
            section: req.user.section || '21',
        });
        // Notify all approved users (including admins) except the creator
        await notifyApprovedUsers({
            excludeUserId: req.user._id,
            title: 'New Assignment',
            message: `${subject} · ${title} (by ${req.user.name})`,
            type: 'assignment',
            link: '/assignments',
        });
        res.status(201).json({ success: true, message: 'Assignment published successfully.', assignment });
    }
    catch (err) {
        next(err);
    }
};
export const submitAssignment = async (req, res, next) => {
    try {
        const { assignmentId } = req.params;
        const { driveFileId, fileName, fileUrl, downloadUrl, fileSize, mimeType, externalLink, notes, fileType } = req.body;
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }
        const finalUrl = String(fileUrl || externalLink || '').trim();
        if (!finalUrl) {
            return next(new AppError('Please upload a file or provide a link.', 400));
        }
        if (fileType === 'link' && !isValidHttpUrl(finalUrl)) {
            return next(new AppError('Please provide a valid http:// or https:// link.', 400));
        }
        let fallbackName = req.user.name + '_SourceFile.pdf';
        if (fileType === 'link') {
            try {
                fallbackName = new URL(finalUrl).hostname;
            }
            catch {
                fallbackName = 'Link';
            }
        }
        const finalName = (fileName || '').trim() || fallbackName;
        const lowerName = finalName.toLowerCase();
        let detectedType = fileType || '';
        if (!detectedType) {
            const lowerMime = (mimeType || '').toLowerCase();
            if (lowerName.endsWith('.ppt') || lowerName.endsWith('.pptx')) detectedType = 'ppt';
            else if (lowerName.endsWith('.pdf')) detectedType = 'pdf';
            else if (lowerName.endsWith('.zip') || lowerName.endsWith('.rar')) detectedType = 'zip';
            else if (lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) detectedType = 'doc';
            else if (lowerMime.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/.test(lowerName)) detectedType = 'image';
            else if (finalUrl.toLowerCase().includes('.ppt')) detectedType = 'ppt';
            else if (finalUrl.toLowerCase().includes('.pdf')) detectedType = 'pdf';
            else detectedType = 'drive';
        }

        // Append to assignment attachments so every student in Section 21 can view & download
        assignment.attachments.push({
            fileName: finalName,
            fileUrl: finalUrl,
            downloadUrl: detectedType === 'link' ? '' : (downloadUrl || ''),
            fileType: detectedType,
            driveFileId,
            fileSize,
            mimeType,
            notes: notes || '',
            uploadedBy: req.user._id,
            uploaderName: req.user.name,
            uploaderRollNumber: req.user.rollNumber,
            uploadedAt: new Date(),
        });
        await assignment.save();

        // Also record submission record
        const isLate = assignment.dueDate ? new Date() > new Date(assignment.dueDate) : false;
        const submission = await Submission.findOneAndUpdate({ assignment: assignmentId, student: req.user._id }, {
            assignment: assignmentId,
            student: req.user._id,
            driveFileId,
            fileName: finalName,
            fileUrl: finalUrl,
            downloadUrl: detectedType === 'link' ? '' : (downloadUrl || ''),
            fileSize,
            mimeType,
            externalLink: finalUrl,
            notes,
            submissionDate: new Date(),
            status: isLate ? 'late' : 'submitted',
        }, { upsert: true, new: true });

        res.status(200).json({
            success: true,
            message: detectedType === 'link' ? 'Link added to assignment.' : 'Source file uploaded to assignment successfully.',
            assignment,
            submission,
        });
    }
    catch (err) {
        next(err);
    }
};
export const getAssignmentSubmissions = async (req, res, next) => {
    try {
        const { assignmentId } = req.params;
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }
        const submissions = await Submission.find({ assignment: assignmentId })
            .populate('student', 'name rollNumber email avatar')
            .sort({ submissionDate: -1 });
        res.status(200).json({
            success: true,
            count: submissions.length,
            assignmentTitle: assignment.title,
            attachments: assignment.attachments,
            submissions,
        });
    }
    catch (err) {
        next(err);
    }
};
export const gradeSubmission = async (req, res, next) => {
    try {
        const { submissionId } = req.params;
        const { grade, feedback } = req.body;
        const submission = await Submission.findById(submissionId).populate('assignment');
        if (!submission)
            return next(new AppError('Submission not found.', 404));
        submission.grade = grade;
        submission.feedback = feedback || '';
        submission.status = 'graded';
        submission.gradedBy = req.user._id;
        await submission.save();
        const notif = await Notification.create({
            recipient: submission.student,
            title: 'Assignment Graded',
            message: `Your submission for ${submission.assignment.title} was graded: ${grade} marks.`,
            type: 'assignment',
            link: '/assignments',
        });
        sendNotificationToUser(submission.student.toString(), notif);
        res.status(200).json({ success: true, message: 'Submission graded successfully.', submission });
    }
    catch (err) {
        next(err);
    }
};
export const toggleAssignmentFileLike = async (req, res, next) => {
    try {
        const { assignmentId, fileId } = req.params;
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }

        const userIdStr = req.user._id.toString();
        const attachment = assignment.attachments.id(fileId);
        if (attachment) {
            if (!Array.isArray(attachment.likes)) attachment.likes = [];
            const alreadyLiked = attachment.likes.some((id) => id.toString() === userIdStr);
            if (alreadyLiked) {
                attachment.likes = attachment.likes.filter((id) => id.toString() !== userIdStr);
            }
            else {
                attachment.likes.push(req.user._id);
            }
            await assignment.save();
            return res.status(200).json({
                success: true,
                liked: !alreadyLiked,
                likeCount: attachment.likes.length,
                likes: attachment.likes.map((id) => id.toString()),
            });
        }

        const submission = await Submission.findOne({ _id: fileId, assignment: assignmentId });
        if (submission) {
            if (!Array.isArray(submission.likes)) submission.likes = [];
            const alreadyLiked = submission.likes.some((id) => id.toString() === userIdStr);
            if (alreadyLiked) {
                submission.likes = submission.likes.filter((id) => id.toString() !== userIdStr);
            }
            else {
                submission.likes.push(req.user._id);
            }
            await submission.save();
            return res.status(200).json({
                success: true,
                liked: !alreadyLiked,
                likeCount: submission.likes.length,
                likes: submission.likes.map((id) => id.toString()),
            });
        }

        return next(new AppError('File not found.', 404));
    }
    catch (err) {
        next(err);
    }
};
export const toggleAssignmentComplete = async (req, res, next) => {
    try {
        const { assignmentId } = req.params;
        const assignment = await Assignment.findById(assignmentId).select('completedBy');
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }

        const userIdStr = req.user._id.toString();
        const alreadyCompleted = (assignment.completedBy || []).some(
            (id) => id.toString() === userIdStr
        );

        await Assignment.updateOne(
            { _id: assignmentId },
            alreadyCompleted
                ? { $pull: { completedBy: req.user._id } }
                : { $addToSet: { completedBy: req.user._id } }
        );

        res.status(200).json({
            success: true,
            isCompleted: !alreadyCompleted,
            message: !alreadyCompleted ? 'Marked as done.' : 'Marked as not done.',
        });
    }
    catch (err) {
        next(err);
    }
};
export const deleteAssignmentFile = async (req, res, next) => {
    try {
        const { assignmentId, fileId } = req.params;
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }

        const attachment = assignment.attachments.id(fileId);
        if (attachment) {
            const ownerId = attachment.uploadedBy || assignment.createdBy;
            if (!isOwnerOrAdmin(ownerId, req.user)) {
                return next(new AppError('You can only delete files that you uploaded.', 403));
            }
            const driveFileId = attachment.driveFileId;
            const fileUrl = attachment.fileUrl;
            attachment.deleteOne();
            await assignment.save();

            // Clean up any matching submission record pointing to the same file
            const matchConditions = [];
            if (driveFileId) matchConditions.push({ driveFileId });
            if (fileUrl) matchConditions.push({ fileUrl }, { externalLink: fileUrl });
            if (matchConditions.length > 0) {
                const subFilter = { assignment: assignmentId, $or: matchConditions };
                if (req.user.role !== 'admin') {
                    subFilter.student = req.user._id;
                }
                await Submission.deleteMany(subFilter);
            }

            await GoogleDriveService.deleteFileIfExists(ownerId, driveFileId);
            return res.status(200).json({ success: true, message: 'File deleted successfully.' });
        }

        const submission = await Submission.findOne({ _id: fileId, assignment: assignmentId });
        if (!submission) {
            return next(new AppError('File not found.', 404));
        }
        if (!isOwnerOrAdmin(submission.student, req.user)) {
            return next(new AppError('You can only delete files that you uploaded.', 403));
        }
        const driveFileId = submission.driveFileId;
        const ownerId = submission.student;
        await Submission.findByIdAndDelete(submission._id);
        await GoogleDriveService.deleteFileIfExists(ownerId, driveFileId);
        res.status(200).json({ success: true, message: 'File deleted successfully.' });
    }
    catch (err) {
        next(err);
    }
};
export const deleteAssignment = async (req, res, next) => {
    try {
        const { assignmentId } = req.params;
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
            return next(new AppError('Assignment not found.', 404));
        }
        if (!isOwnerOrAdmin(assignment.createdBy, req.user)) {
            return next(new AppError('You can only delete assignments that you posted.', 403));
        }

        const submissions = await Submission.find({ assignment: assignmentId });
        const driveDeletions = [];
        const seenDriveIds = new Set();
        for (const att of assignment.attachments || []) {
            if (att.driveFileId && !seenDriveIds.has(att.driveFileId)) {
                seenDriveIds.add(att.driveFileId);
                driveDeletions.push(GoogleDriveService.deleteFileIfExists(att.uploadedBy || assignment.createdBy, att.driveFileId));
            }
        }
        for (const sub of submissions) {
            if (sub.driveFileId && !seenDriveIds.has(sub.driveFileId)) {
                seenDriveIds.add(sub.driveFileId);
                driveDeletions.push(GoogleDriveService.deleteFileIfExists(sub.student, sub.driveFileId));
            }
        }

        await Submission.deleteMany({ assignment: assignmentId });
        await Assignment.findByIdAndDelete(assignmentId);
        await Promise.allSettled(driveDeletions);

        res.status(200).json({ success: true, message: 'Assignment deleted successfully.' });
    }
    catch (err) {
        next(err);
    }
};
// --- PROJECTS ---
export const getProjects = async (_req, res, next) => {
    try {
        const projects = await Project.find().populate('leader', 'name rollNumber email').sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: projects.length, projects });
    }
    catch (err) {
        next(err);
    }
};
export const createProject = async (req, res, next) => {
    try {
        const { title, description, subject, teamMembers, status, deadline, githubUrl, driveFolderId, resources, progressPercentage } = req.body;
        if (!title || !description || !subject) {
            return next(new AppError('Title, description, and subject are required.', 400));
        }
        const project = await Project.create({
            title,
            description,
            subject,
            teamMembers: teamMembers || [{ name: req.user.name, rollNumber: req.user.rollNumber }],
            leader: req.user._id,
            status: status || 'planning',
            deadline,
            githubUrl,
            driveFolderId,
            resources: resources || [],
            progressPercentage: progressPercentage || 0,
            section: req.user.section || '21',
        });
        res.status(201).json({ success: true, message: 'Project created successfully.', project });
    }
    catch (err) {
        next(err);
    }
};
export const updateProject = async (req, res, next) => {
    try {
        const { projectId } = req.params;
        const project = await Project.findByIdAndUpdate(projectId, req.body, { new: true });
        if (!project)
            return next(new AppError('Project not found.', 404));
        res.status(200).json({ success: true, message: 'Project updated.', project });
    }
    catch (err) {
        next(err);
    }
};
// --- LAB RECORDS ---
export const getLabRecords = async (req, res, next) => {
    try {
        const { subject } = req.query;
        const filter = {};
        if (subject)
            filter.subject = subject;
        const records = await LabRecord.find(filter).sort({ subject: 1, experimentNumber: 1 });
        res.status(200).json({ success: true, count: records.length, records });
    }
    catch (err) {
        next(err);
    }
};
export const createLabRecord = async (req, res, next) => {
    try {
        const { subject, experimentNumber, experimentName, aim, description, sampleCode, labManualDriveId, labManualUrl, labManualDownloadUrl, dueDate } = req.body;
        if (!subject || !experimentNumber || !experimentName) {
            return next(new AppError('Subject, experimentNumber, and experimentName are required.', 400));
        }
        const record = await LabRecord.create({
            subject,
            experimentNumber,
            experimentName,
            aim: aim || '',
            description: description || '',
            sampleCode: sampleCode || '',
            labManualDriveId,
            labManualUrl,
            labManualDownloadUrl: labManualDownloadUrl || '',
            dueDate,
            createdBy: req.user._id,
            section: req.user.section || '21',
        });
        res.status(201).json({ success: true, message: 'Lab record experiment added.', record });
    }
    catch (err) {
        next(err);
    }
};
export const deleteLabRecord = async (req, res, next) => {
    try {
        const { recordId } = req.params;
        const record = await LabRecord.findById(recordId);
        if (!record) {
            return next(new AppError('Lab record not found.', 404));
        }
        if (!isOwnerOrAdmin(record.createdBy, req.user)) {
            return next(new AppError('You can only delete lab records that you uploaded.', 403));
        }
        await LabRecord.findByIdAndDelete(recordId);
        await GoogleDriveService.deleteFileIfExists(record.createdBy, record.labManualDriveId);
        res.status(200).json({ success: true, message: 'Lab record deleted successfully.' });
    }
    catch (err) {
        next(err);
    }
};
// --- SUBJECT RESOURCES (LECTURE & LAB) ---
export const getResources = async (req, res, next) => {
    try {
        const { subject, category, search } = req.query;
        const filter = {};
        if (subject && subject !== 'All')
            filter.subject = subject;
        if (category && category !== 'all')
            filter.category = category;
        if (search) {
            filter.$or = [
                { title: new RegExp(search, 'i') },
                { tags: new RegExp(search, 'i') },
                { description: new RegExp(search, 'i') },
            ];
        }
        const resources = await Resource.find(filter)
            .populate('uploadedBy', 'name rollNumber')
            .sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: resources.length, resources });
    }
    catch (err) {
        next(err);
    }
};
export const createResource = async (req, res, next) => {
    try {
        const { title, subject, category, description, unit, driveFileId, fileUrl, downloadUrl, fileName, fileSize, mimeType, externalUrl, tags } = req.body;
        if (!title || !subject || !category || !fileName) {
            return next(new AppError('Title, subject, category, and fileName are required.', 400));
        }
        const resource = await Resource.create({
            title,
            subject,
            category,
            description: description || '',
            unit: unit || '',
            uploadedBy: req.user._id,
            driveFileId: driveFileId || '',
            fileUrl: fileUrl || '',
            downloadUrl: downloadUrl || '',
            fileName,
            fileSize: fileSize || 0,
            mimeType: mimeType || 'application/pdf',
            externalUrl: externalUrl || '',
            tags: tags || [],
            section: req.user.section || '21',
        });
        res.status(201).json({ success: true, message: 'Resource shared successfully.', resource });
    }
    catch (err) {
        next(err);
    }
};
export const deleteResource = async (req, res, next) => {
    try {
        const { resourceId } = req.params;
        const resource = await Resource.findById(resourceId);
        if (!resource) {
            return next(new AppError('Resource not found.', 404));
        }
        if (!isOwnerOrAdmin(resource.uploadedBy, req.user)) {
            return next(new AppError('You can only delete resources that you uploaded.', 403));
        }
        await Resource.findByIdAndDelete(resourceId);
        await GoogleDriveService.deleteFileIfExists(resource.uploadedBy, resource.driveFileId);
        res.status(200).json({ success: true, message: 'Resource deleted successfully.' });
    }
    catch (err) {
        next(err);
    }
};
// --- QUESTION PAPERS (FA-1 to FA-4, Semester-End) ---
export const getQuestionPapers = async (req, res, next) => {
    try {
        const { subject, examType, academicYear } = req.query;
        const filter = {};
        if (subject && subject !== 'All')
            filter.subject = subject;
        if (examType && examType !== 'all')
            filter.examType = examType;
        if (academicYear)
            filter.academicYear = academicYear;
        const papers = await QuestionPaper.find(filter)
            .populate('uploadedBy', 'name rollNumber')
            .sort({ academicYear: -1, examType: 1 });
        res.status(200).json({ success: true, count: papers.length, papers });
    }
    catch (err) {
        next(err);
    }
};
export const createQuestionPaper = async (req, res, next) => {
    try {
        const { subject, subjectCode, examType, academicYear, semester, driveFileId, fileUrl, downloadUrl, fileName, fileSize, mimeType, solutionAvailable, solutionDriveFileId, solutionUrl, solutionDownloadUrl } = req.body;
        if (!subject || !examType || !academicYear || !fileName) {
            return next(new AppError('Subject, examType, academicYear, and fileName are required.', 400));
        }
        const paper = await QuestionPaper.create({
            subject,
            subjectCode: subjectCode || '',
            examType,
            academicYear,
            semester: semester || 'Semester VI',
            driveFileId,
            fileUrl,
            downloadUrl: downloadUrl || '',
            fileName,
            fileSize: fileSize || 0,
            mimeType: mimeType || 'application/pdf',
            solutionAvailable: !!solutionAvailable,
            solutionDriveFileId,
            solutionUrl,
            solutionDownloadUrl: solutionDownloadUrl || '',
            uploadedBy: req.user._id,
            section: req.user.section || '21',
        });
        res.status(201).json({ success: true, message: 'Question paper archived.', paper });
    }
    catch (err) {
        next(err);
    }
};
export const deleteQuestionPaper = async (req, res, next) => {
    try {
        const { paperId } = req.params;
        const paper = await QuestionPaper.findById(paperId);
        if (!paper) {
            return next(new AppError('Question paper not found.', 404));
        }
        if (!isOwnerOrAdmin(paper.uploadedBy, req.user)) {
            return next(new AppError('You can only delete question papers that you uploaded.', 403));
        }
        await QuestionPaper.findByIdAndDelete(paperId);
        await Promise.allSettled([
            GoogleDriveService.deleteFileIfExists(paper.uploadedBy, paper.driveFileId),
            GoogleDriveService.deleteFileIfExists(paper.uploadedBy, paper.solutionDriveFileId),
        ]);
        res.status(200).json({ success: true, message: 'Question paper deleted successfully.' });
    }
    catch (err) {
        next(err);
    }
};
// --- TIMETABLE ---
export const getTimetable = async (req, res, next) => {
    try {
        const section = req.user?.section || '21';
        const entries = await TimetableEntry.find({ section }).sort({ day: 1, periodNumber: 1 });
        res.status(200).json({ success: true, count: entries.length, timetable: entries });
    }
    catch (err) {
        next(err);
    }
};
export const updateTimetableEntry = async (req, res, next) => {
    try {
        const section = req.user?.section || '21';
        const { day, periodNumber, startTime, endTime, subject, subjectCode, roomNumber, type } = req.body;
        if (!day || !periodNumber || !startTime || !endTime || !subject) {
            return next(new AppError('Day, period number, start time, end time, and subject are required.', 400));
        }
        const entry = await TimetableEntry.findOneAndUpdate({ day, periodNumber, section }, {
            day,
            periodNumber,
            startTime: String(startTime).trim(),
            endTime: String(endTime).trim(),
            subject: String(subject).trim(),
            subjectCode: subjectCode || '',
            facultyName: '',
            roomNumber: roomNumber ? String(roomNumber).trim() : '',
            type: type || 'theory',
            section,
        }, { upsert: true, new: true, runValidators: true });
        res.status(200).json({ success: true, message: 'Timetable entry updated.', entry });
    }
    catch (err) {
        next(err);
    }
};
export const extractTimetableFromImage = async (req, res, next) => {
    try {
        if (!req.file) {
            return next(new AppError('Please upload a timetable image (PNG, JPG, or WEBP).', 400));
        }
        const entries = await extractTimetableFromImageBuffer(req.file.buffer, req.file.mimetype);
        res.status(200).json({
            success: true,
            count: entries.length,
            entries,
        });
    }
    catch (err) {
        next(err);
    }
};
export const replaceTimetable = async (req, res, next) => {
    try {
        const section = req.user?.section || '21';
        const rawEntries = req.body?.entries;
        if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
            return next(new AppError('Provide at least one valid timetable entry to save.', 400));
        }
        const normalized = normalizeTimetableEntries(rawEntries);
        if (normalized.length === 0) {
            return next(new AppError('No valid timetable entries found in the submitted list.', 400));
        }
        const docs = normalized.map((entry) => ({
            ...entry,
            section,
            subjectCode: '',
            facultyName: '',
        }));
        await TimetableEntry.deleteMany({ section });
        const inserted = await TimetableEntry.insertMany(docs);
        res.status(200).json({
            success: true,
            message: `Timetable updated with ${inserted.length} periods.`,
            count: inserted.length,
            timetable: inserted,
        });
    }
    catch (err) {
        next(err);
    }
};
export const deleteTimetableEntry = async (req, res, next) => {
    try {
        const { entryId } = req.params;
        const deleted = await TimetableEntry.findByIdAndDelete(entryId);
        if (!deleted) {
            return next(new AppError('Timetable entry not found.', 404));
        }
        res.status(200).json({ success: true, message: 'Timetable entry deleted.' });
    }
    catch (err) {
        next(err);
    }
};
