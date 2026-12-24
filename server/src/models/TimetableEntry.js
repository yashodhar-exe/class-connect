import mongoose, { Schema } from 'mongoose';
const timetableEntrySchema = new Schema({
    day: {
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        required: [true, 'Day is required'],
    },
    periodNumber: {
        type: Number,
        required: [true, 'Period number is required'],
        min: 1,
        max: 12,
    },
    startTime: {
        type: String,
        required: [true, 'Start time is required (e.g. 08:15)'],
    },
    endTime: {
        type: String,
        required: [true, 'End time is required (e.g. 09:45)'],
    },
    subject: {
        type: String,
        required: [true, 'Subject is required'],
        trim: true,
    },
    subjectCode: {
        type: String,
        default: '',
        trim: true,
    },
    facultyName: {
        type: String,
        default: '',
        trim: true,
    },
    roomNumber: {
        type: String,
        default: '',
        trim: true,
    },
    type: {
        type: String,
        enum: ['theory', 'lab', 'tutorial', 'seminar', 'library', 'sports', 'other'],
        default: 'theory',
    },
    section: {
        type: String,
        default: '21',
        trim: true,
    },
}, {
    timestamps: true,
});
timetableEntrySchema.index({ day: 1, periodNumber: 1, section: 1 }, { unique: true });
export const TimetableEntry = mongoose.model('TimetableEntry', timetableEntrySchema);
