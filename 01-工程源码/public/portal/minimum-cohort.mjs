export const MIN_COHORT_SIZE = 5;

export function hasAnalysisCohort(count) {
  return Number.isInteger(count) && count >= MIN_COHORT_SIZE;
}

export function analysisRecordKey(record) {
  return JSON.stringify([record.name, record.type, record.id || [record.unitId, record.trainingDate || record.createdAt]]);
}
