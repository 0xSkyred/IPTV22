const db = require('./db');

/**
 * Shared helpers to update processing job status/progress in the database.
 * Eliminates repeated UPDATE queries scattered throughout the AI pipeline.
 */

async function updateJobProgress(jobId, progress) {
  return db.query(
    'UPDATE processing_jobs SET progress = $1 WHERE id = $2',
    [progress, jobId]
  );
}

async function updateJobStatus(jobId, { status, progress, errorMessage, s3OutputUrl }) {
  if (status === 'completed') {
    return db.query(
      'UPDATE processing_jobs SET status = $1, progress = $2, s3_output_url = $3, completed_at = NOW() WHERE id = $4',
      [status, progress, s3OutputUrl, jobId]
    );
  }

  if (status === 'failed') {
    return db.query(
      'UPDATE processing_jobs SET status = $1, error_message = $2 WHERE id = $3',
      [status, errorMessage, jobId]
    );
  }

  return db.query(
    'UPDATE processing_jobs SET status = $1, progress = $2 WHERE id = $3',
    [status, progress, jobId]
  );
}

module.exports = { updateJobProgress, updateJobStatus };
