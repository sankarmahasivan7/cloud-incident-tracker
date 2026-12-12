import mongoose from 'mongoose';

const cleanOutput = (_doc, ret) => {
  delete ret.__v;
  return ret;
};

const postMortemSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: [true, 'Referenced incident is required'],
      unique: true,
      immutable: true,
    },
    summary: {
      type: String,
      required: [true, 'Incident summary is required'],
      trim: true,
      minlength: [10, 'Summary must be at least 10 characters'],
      maxlength: [5000, 'Summary cannot exceed 5000 characters'],
    },
    rootCause: {
      type: String,
      required: [true, 'Root cause is required'],
      trim: true,
      minlength: [10, 'Root cause must be at least 10 characters'],
      maxlength: [5000, 'Root cause cannot exceed 5000 characters'],
    },
    businessImpact: {
      type: String,
      required: [true, 'Business impact is required'],
      trim: true,
      minlength: [5, 'Business impact must be at least 5 characters'],
      maxlength: [3000, 'Business impact cannot exceed 3000 characters'],
    },
    resolutionSteps: {
      type: String,
      required: [true, 'Resolution steps are required'],
      trim: true,
      minlength: [5, 'Resolution steps must be at least 5 characters'],
      maxlength: [5000, 'Resolution steps cannot exceed 5000 characters'],
    },
    lessonsLearned: {
      type: String,
      required: [true, 'Lessons learned are required'],
      trim: true,
      minlength: [5, 'Lessons learned must be at least 5 characters'],
      maxlength: [5000, 'Lessons learned cannot exceed 5000 characters'],
    },
    preventiveActions: {
      type: String,
      required: [true, 'Preventive actions are required'],
      trim: true,
      minlength: [5, 'Preventive actions must be at least 5 characters'],
      maxlength: [5000, 'Preventive actions cannot exceed 5000 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Authoring user is required'],
      immutable: true,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: cleanOutput },
    toObject: { transform: cleanOutput },
  }
);

postMortemSchema.index({ createdBy: 1, createdAt: -1 });
postMortemSchema.index({ createdAt: -1 });

const PostMortem = mongoose.model('PostMortem', postMortemSchema);

export default PostMortem;
