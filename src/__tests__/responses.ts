/**
 * A body for each endpoint the poll requests, as the fake serves them.
 *
 * These are not captures. They are built from the shapes in `../schemas`, which were derived
 * from live responses, and borrow the example values quoted there (`EYE-MDL - Clock`,
 * `LogRotationJob`, the offset-less .NET timestamps). Replace them with captures from a
 * device when one is to hand, noting the state it was in.
 */
export const responses = {
	getModes: '[{"id":1,"name":"EYE-MDL - Clock","desciption":""},{"id":2,"name":"","desciption":""}]',
	getGroups: '[{"id":3,"name":"Foyer"}]',
	getMessages: '[{"id":5,"name":"Doors open"}]',
	getStatus: '{"id":"Node 1","status":"Ok"}',
	getIngesterJobs:
		'[{"jobName":"LogRotationJob","jobStatus":"Started","jobStatusTime":"2026-08-26T04:38:15.436","lastRunStatus":"Completed","lastRunTime":"2026-08-26T04:38:15.436"},' +
		'{"jobName":"RealtimeCleaner_16","jobStatus":"Stopped","jobStatusTime":"2026-08-26T04:38:15.436","lastRunStatus":"Failed","lastRunTime":"2026-08-26T04:38:15.436"}]',
} as const
