import mongoose, { Schema } from 'mongoose';
const labRecordSchema = new Schema({
    subject: {
        type: String,
        required: [true, 'Subject is required'],
        trim: true,
    },
    experimentNumber: {
        type: Number,
        required: [true, 'Experiment number is required'],
    },
    experimentName: {
        type: String,
        required: [true, 'Experiment name is required'],
        trim: true,
    },
    aim: {
        type: String,
        default: '',
    },
    description: {
        type: String,
        default: '',
    },
    sampleCode: {
        type: String,
        default: '',
    },
    labManualDriveId: {
        type: String,
        default: '',
    },
    labManualUrl: {
        type: String,
        default: '',
    },
    labManualDownloadUrl: {
        type: String,
        default: '',
    },
    dueDate: {
        type: Date,
    },
    section: {
        type: String,
        default: '21',
        trim: true,
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
}, {
    timestamps: true,
});
labRecordSchema.index({ subject: 1, experimentNumber: 1, section: 1 }, { unique: true });
export const LabRecord = mongoose.model('LabRecord', labRecordSchema);
