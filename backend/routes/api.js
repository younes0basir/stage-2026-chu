const express = require('express');
const router = express.Router();

// Import all sub-routers
const authRouter = require('./auth');
const patientsRouter = require('./patients');
const visitsRouter = require('./visits');
const triageRouter = require('./triage');
const queueRouter = require('./queue');
const resourcesRouter = require('./resources');
const staffRouter = require('./staff');
const dashboardRouter = require('./dashboard');
const consultationsRouter = require('./consultations');
const prescriptionsRouter = require('./prescriptions');
const notificationsRouter = require('./notifications');
const systemRouter = require('./system');
const usersRouter = require('./users');

// Mount sub-routers
router.use('/auth', authRouter);
router.use('/patients', patientsRouter);
router.use('/visits', visitsRouter);
router.use('/triage', triageRouter);
router.use('/queue', queueRouter);
router.use('/resources', resourcesRouter);
router.use('/staff', staffRouter);
router.use('/dashboard', dashboardRouter);
router.use('/consultations', consultationsRouter);
router.use('/prescriptions', prescriptionsRouter);
router.use('/notifications', notificationsRouter);
router.use('/users', usersRouter);

// System-level routes (zones, symptoms, roles, audit-logs)
router.use('/', systemRouter);

module.exports = router;
