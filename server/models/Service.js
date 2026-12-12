import mongoose from 'mongoose';

export const SERVICE_ENVIRONMENTS = Object.freeze({
  PRODUCTION: 'PRODUCTION',
  STAGING: 'STAGING',
  DEVELOPMENT: 'DEVELOPMENT',
});

const cleanOutput = (_doc, ret) => {
  delete ret.__v;
  return ret;
};

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Service description is required'],
      trim: true,
      minlength: [5, 'Service description must be at least 5 characters'],
      maxlength: [1000, 'Service description cannot exceed 1000 characters'],
    },
    environment: {
      type: String,
      required: [true, 'Service environment is required'],
      enum: {
        values: Object.values(SERVICE_ENVIRONMENTS),
        message: 'Environment must be PRODUCTION, STAGING, or DEVELOPMENT',
      },
      default: SERVICE_ENVIRONMENTS.PRODUCTION,
      uppercase: true,
      trim: true,
    },
    owner: {
      type: String,
      required: [true, 'Service owner is required'],
      trim: true,
      minlength: [2, 'Service owner must be at least 2 characters'],
      maxlength: [100, 'Service owner cannot exceed 100 characters'],
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { virtuals: true, transform: cleanOutput },
    toObject: { virtuals: true, transform: cleanOutput },
  }
);

serviceSchema.index({ environment: 1, name: 1 });
serviceSchema.index({ createdAt: -1 });

serviceSchema.virtual('incidents', {
  ref: 'Incident',
  localField: '_id',
  foreignField: 'affectedServices',
});

const Service = mongoose.model('Service', serviceSchema);

export default Service;
