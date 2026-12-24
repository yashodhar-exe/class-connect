import { GoogleGenAI } from '@google/genai';
import { ENV, isGeminiConfigured } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export const VALID_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const VALID_TYPES = ['theory', 'lab', 'tutorial', 'seminar', 'library', 'sports', 'other'];

const DAY_INDEX = new Map(VALID_DAYS.map((day, idx) => [day, idx]));

const TIMETABLE_JSON_SCHEMA = {
    type: 'object',
    properties: {
        entries: {
            type: 'array',
            description: 'All class periods extracted from the timetable grid, excluding breaks and faculty tables.',
            items: {
                type: 'object',
                properties: {
                    day: {
                        type: 'string',
                        enum: VALID_DAYS,
                        description: 'Day of the week for the row.',
                    },
                    startTime: {
                        type: 'string',
                        description: 'Start time in 24-hour HH:MM format (e.g. 08:15, 13:30).',
                    },
                    endTime: {
                        type: 'string',
                        description: 'End time in 24-hour HH:MM format (e.g. 09:45, 15:45).',
                    },
                    subject: {
                        type: 'string',
                        description: 'Subject or activity name exactly as shown in the cell (keep concise if a vertical cell has long slash-separated text).',
                    },
                    roomNumber: {
                        type: 'string',
                        description: 'Room code without the "Room:" prefix (e.g. N408). Empty string if missing or blank.',
                    },
                    type: {
                        type: 'string',
                        enum: VALID_TYPES,
                        description: 'Session type: (L)->theory, (P)->lab, (T)->tutorial, LIBRARY->library, SPORTS->sports, SEMINAR->seminar, otherwise other.',
                    },
                },
                required: ['day', 'startTime', 'endTime', 'subject', 'roomNumber', 'type'],
            },
        },
    },
    required: ['entries'],
};

const EXTRACTION_PROMPT = [
    'Extract the complete weekly class timetable from this image into JSON.',
    'Rules:',
    '1. Extract every teaching/activity row for Monday through Saturday.',
    '2. Completely ignore any "CLASS TEACHER", "Course", or "Assigned faculty" tables below the timetable grid. Do NOT extract faculty names.',
    '3. Skip all "BREAK" or "LUNCH" columns.',
    '4. Respect merged cells carefully: if one cell spans multiple time columns horizontally (for example 08:15-9:00 and 9:00-9:45), emit ONE entry with startTime="08:15" and endTime="09:45".',
    '5. If a cell spans multiple days vertically (like a right-most Self-Learning column), emit an entry for each day it applies to with a concise subject name (e.g. "Self-Learning / Projects").',
    '6. Convert ALL times to 24-hour HH:MM format (e.g. 08:15, 09:00, 10:45, 12:15, 01:30 -> 13:30, 02:15 -> 14:15, 03:00 -> 15:00, 03:45 -> 15:45, 04:30 -> 16:30).',
    '7. Clean roomNumber by removing any "Room:" label prefix. Use "" if empty or absent.',
    '8. Classify type: "(L)" -> "theory", "(P)" -> "lab", "(T)" -> "tutorial", "LIBRARY" -> "library", "SPORTS" -> "sports", "SEMINAR" -> "seminar", anything else -> "other".',
].join('\n');

const normalizeTime = (value) => {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (!match) return '';
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const meridiem = match[3]?.toUpperCase();
    if (minute < 0 || minute > 59) return '';
    if (meridiem === 'PM' && hour < 12) hour += 12;
    else if (meridiem === 'AM' && hour === 12) hour = 0;
    else if (!meridiem && hour >= 1 && hour <= 6) hour += 12; // Afternoon university slots (e.g. 01:30 -> 13:30)
    if (hour < 0 || hour > 23) return '';
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

const normalizeDay = (value) => {
    if (typeof value !== 'string') return '';
    const cleaned = value.trim().toLowerCase();
    return VALID_DAYS.find((d) => d.toLowerCase() === cleaned) || '';
};

const normalizeRoom = (value) => {
    if (typeof value !== 'string') return '';
    return value.replace(/^room\s*:?\s*/i, '').trim();
};

const isBreakSubject = (subject) => /^(break|lunch|short break|tea break|recess)$/i.test(subject.trim());

/**
 * Validates, cleans, sorts chronologically per day, and assigns sequential period numbers.
 */
export const normalizeTimetableEntries = (rawEntries = []) => {
    if (!Array.isArray(rawEntries)) return [];

    const byDay = new Map(VALID_DAYS.map((day) => [day, []]));
    for (const item of rawEntries) {
        if (!item || typeof item !== 'object') continue;
        const day = normalizeDay(item.day);
        const startTime = normalizeTime(item.startTime);
        const endTime = normalizeTime(item.endTime);
        const subject = typeof item.subject === 'string' ? item.subject.replace(/\s+/g, ' ').trim() : '';
        if (!day || !startTime || !endTime || !subject || isBreakSubject(subject)) continue;

        const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'theory';
        const type = VALID_TYPES.includes(rawType) ? rawType : 'other';
        const roomNumber = normalizeRoom(item.roomNumber);

        byDay.get(day).push({
            day,
            startTime,
            endTime,
            subject,
            roomNumber,
            type,
            facultyName: '',
        });
    }

    const normalized = [];
    for (const day of VALID_DAYS) {
        const dayItems = byDay.get(day);
        dayItems.sort((a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime));

        const seen = new Set();
        let periodNumber = 1;
        for (const item of dayItems) {
            if (periodNumber > 12) break;
            const dedupeKey = `${item.startTime}|${item.endTime}|${item.subject.toLowerCase()}`;
            if (seen.has(dedupeKey)) continue;
            seen.add(dedupeKey);
            normalized.push({
                ...item,
                periodNumber,
            });
            periodNumber += 1;
        }
    }

    normalized.sort((a, b) => (DAY_INDEX.get(a.day) ?? 99) - (DAY_INDEX.get(b.day) ?? 99) || a.periodNumber - b.periodNumber);
    return normalized;
};

/**
 * Extracts structured timetable periods from an uploaded image using Gemini API.
 */
export const extractTimetableFromImageBuffer = async (buffer, mimeType = 'image/png') => {
    if (!isGeminiConfigured()) {
        throw new AppError(
            'Gemini AI is not configured yet. Add GEMINI_API_KEY to server/.env and restart the backend server.',
            503,
            { code: 'GEMINI_NOT_CONFIGURED' }
        );
    }

    const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
    const base64Image = buffer.toString('base64');

    const client = new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY.trim() });
    const fallbackModels = [...new Set([ENV.GEMINI_MODEL, 'gemini-4-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'])];

    let interaction;
    let lastError;
    for (let i = 0; i < fallbackModels.length; i += 1) {
        const model = fallbackModels[i];
        try {
            interaction = await client.interactions.create({
                model,
                input: [
                    { type: 'text', text: EXTRACTION_PROMPT },
                    { type: 'image', data: base64Image, mime_type: normalizedMime },
                ],
                store: false,
                response_format: {
                    type: 'text',
                    mime_type: 'application/json',
                    schema: TIMETABLE_JSON_SCHEMA,
                },
            });
            lastError = null;
            break;
        }
        catch (err) {
            lastError = err;
            const msg = err?.message || 'Unknown Gemini API error';
            const status = err?.status || err?.statusCode;
            const isTransient =
                status === 503 ||
                status === 500 ||
                /503|high demand|overloaded|unavailable/i.test(msg);

            if (isTransient && i < fallbackModels.length - 1) {
                console.warn(`[gemini] ${model} unavailable, retrying with ${fallbackModels[i + 1]}`);
                continue;
            }
            if (status === 401 || status === 403 || /api key|unauthorized|permission/i.test(msg)) {
                throw new AppError('Gemini API key is invalid or unauthorized. Double-check GEMINI_API_KEY in server/.env.', 400);
            }
            if (status === 429 || /rate limit|quota/i.test(msg)) {
                throw new AppError('Gemini API quota or rate limit exceeded. Please wait a moment and try again.', 429);
            }
            throw new AppError(`Gemini AI extraction failed: ${msg}`, 502);
        }
    }

    if (!interaction && lastError) {
        throw new AppError(`Gemini AI extraction failed: ${lastError.message}`, 502);
    }

    const outputText = interaction?.output_text;
    if (!outputText) {
        throw new AppError('Gemini AI returned an empty response. Try uploading a clearer screenshot.', 502);
    }

    let parsed;
    try {
        parsed = JSON.parse(outputText);
    }
    catch {
        throw new AppError('Could not parse Gemini AI response as valid timetable JSON. Please try again.', 502);
    }

    const entries = normalizeTimetableEntries(parsed?.entries);
    if (entries.length === 0) {
        throw new AppError('No timetable periods were detected in the image. Make sure the Monday–Saturday grid is clearly visible.', 400);
    }

    return entries;
};
