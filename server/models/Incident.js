import mongoose from 'mongoose';
import { generateIncidentId } from '../utils/generateIncidentId.js';

export const INCIDENT_SEVERITIES = Object.freeze(['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4']);

export const INCIDENT_STATUSES = Object.freeze({
  INVESTIGATING: 'INVESTIGATING',
  MITIGATED: 'MITIGATED',
  RESOLVED: 'RESOLVED',
});

const INCIDENT_ID_REGEX = /^INC-[A-Z0-9-]+$/;

const cleanOutput = (_doc, ret) => {
  delete ret.__v;
  return ret;
};

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      required: true,
      enum: Object.values(INCIDENT_STATUSES),
    },
    newStatus: {
      type: String,
      required: true,
      enum: Object.values(INCIDENT_STATUSES),
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Transition comment cannot exceed 1000 characters'],
      default: null,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    detectedAt: {
      type: Date,
      required: [true, 'Detection timestamp is required'],
      default: Date.now,
    },
    incidentId: {
      type: String,
      required: [true, 'Incident ID is required'],
      unique: true,
      immutable: true,
      uppercase: true,
      trim: true,
      default: function () {
        return generateIncidentId(
          this.detectedAt instanceof Date ? this.detectedAt : new Date()
        );
      },
      match: [INCIDENT_ID_REGEX, 'Incident ID must follow the INC-* format'],
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [200, 'Incident title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Incident description must be at least 10 characters'],
      maxlength: [5000, 'Incident description cannot exceed 5000 characters'],
    },
    severity: {
      type: String,
      required: [true, 'Incident severity is required'],
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Severity must be one of SEV-1, SEV-2, SEV-3, or SEV-4',
      },
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      required: [true, 'Incident status is required'],
      enum: {
        values: Object.values(INCIDENT_STATUSES),
        message: 'Status must be INVESTIGATING, MITIGATED, or RESOLVED',
      },
      default: INCIDENT_STATUSES.INVESTIGATING,
      uppercase: true,
      trim: true,
    },
    affectedServices: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Service',
          required: true,
        },
      ],
      required: [true, 'At least one affected service is required'],
      validate: {
        validator: (services) => Array.isArray(services) && services.length > 0,
        message: 'At least one affected service must be associated with the incident',
      },
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporting user is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    mitigatedAt: {
      type: Date,
      default: null,
      validate: {
        validator: function (value) {
          if (!value || !this.detectedAt) {
            return true;
          }
          return value >= this.detectedAt;
        },
        message: 'Mitigation timestamp cannot precede detection timestamp',
      },
    },
    resolvedAt: {
      type: Date,
      default: null,
      validate: {
        validator: function (value) {
          if (!value) {
            return true;
          }
          if (this.detectedAt && value < this.detectedAt) {
            return false;
          }
          if (this.mitigatedAt && value < this.mitigatedAt) {
            return false;
          }
          return true;
        },
        message: 'Resolution timestamp cannot precede detection or mitigation timestamps',
      },
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { virtuals: true, transform: cleanOutput },
    toObject: { virtuals: true, transform: cleanOutput },
  }
);

incidentSchema.index({ severity: 1 });
incidentSchema.index({ status: 1 });
incidentSchema.index({ detectedAt: -1 });
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ status: 1, severity: 1, detectedAt: -1 });
incidentSchema.index({ affectedServices: 1, status: 1 });
incidentSchema.index({ affectedServices: 1, detectedAt: -1 });
incidentSchema.index({ reportedBy: 1 });
incidentSchema.index({ assignedTo: 1 });

incidentSchema.virtual('postMortem', {
  ref: 'PostMortem',
  localField: '_id',
  foreignField: 'incident',
  justOne: true,
});

const Incident = mongoose.model('Incident', incidentSchema);

export default Incident;
