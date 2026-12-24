import { Router } from 'express';
import { getAssignments, createAssignment, deleteAssignment, toggleAssignmentComplete, submitAssignment, toggleAssignmentFileLike, deleteAssignmentFile, getAssignmentSubmissions, gradeSubmission, getProjects, createProject, updateProject, getLabRecords, createLabRecord, deleteLabRecord, getResources, createResource, deleteResource, getQuestionPapers, createQuestionPaper, deleteQuestionPaper, getTimetable, updateTimetableEntry, extractTimetableFromImage, replaceTimetable, deleteTimetableEntry, } from '../controllers/academicController.js';
import { authenticate, requireApproved, requireAdmin } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
const router = Router();
// All academic routes require logged-in and approved status
router.use(authenticate, requireApproved);
// Assignments
router.get('/assignments', getAssignments);
router.post('/assignments', createAssignment);
router.patch('/assignments/:assignmentId/toggle-complete', toggleAssignmentComplete);
router.delete('/assignments/:assignmentId', deleteAssignment);
router.post('/assignments/:assignmentId/submit', submitAssignment);
router.post('/assignments/:assignmentId/files', submitAssignment);
router.post('/assignments/:assignmentId/files/:fileId/like', toggleAssignmentFileLike);
router.delete('/assignments/:assignmentId/files/:fileId', deleteAssignmentFile);
router.get('/assignments/:assignmentId/submissions', getAssignmentSubmissions);
router.post('/submissions/:submissionId/grade', requireAdmin, gradeSubmission);
// Projects
router.get('/projects', getProjects);
router.post('/projects', createProject);
router.put('/projects/:projectId', updateProject);
// Lab Records
router.get('/lab-records', getLabRecords);
router.post('/lab-records', requireAdmin, createLabRecord);
router.delete('/lab-records/:recordId', deleteLabRecord);
// Subject Resources
router.get('/resources', getResources);
router.post('/resources', createResource);
router.delete('/resources/:resourceId', deleteResource);
// Question Papers (PYQ FA-1 to FA-4)
router.get('/question-papers', getQuestionPapers);
router.post('/question-papers', createQuestionPaper);
router.delete('/question-papers/:paperId', deleteQuestionPaper);
// Timetable
router.get('/timetable', getTimetable);
router.post('/timetable', requireAdmin, updateTimetableEntry);
router.post('/timetable/extract', requireAdmin, imageUpload.single('image'), extractTimetableFromImage);
router.put('/timetable/bulk', requireAdmin, replaceTimetable);
router.delete('/timetable/:entryId', requireAdmin, deleteTimetableEntry);
export default router;
