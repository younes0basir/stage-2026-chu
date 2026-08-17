const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const PDFDocument = require('pdfkit');
const authenticate = require('../middleware/auth');

const ok = (res, data, message = 'Success', status = 200) =>
  res.status(status).json({ success: true, data, message, timestamp: new Date().toISOString() });

const fail = (res, error, code = 'ERROR', status = 400) =>
  res.status(status).json({ success: false, error, code, timestamp: new Date().toISOString() });

// ─────────────────────────────────────────────
// API 46 – Create Prescription
// POST /api/prescriptions
// ─────────────────────────────────────────────
router.post('/', authenticate, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { consultation_id, doctor_id, items } = req.body;
    if (!consultation_id || !items || items.length === 0) {
      return fail(res, 'consultation_id and items are required.', 'VALIDATION_ERROR');
    }

    const prescResult = await client.query(
      `INSERT INTO prescriptions (consultation_id, doctor_id)
       VALUES ($1, $2) RETURNING *`,
      [consultation_id, doctor_id || req.user.id]
    );
    const prescription = prescResult.rows[0];

    const createdItems = [];
    for (const item of items) {
      // Map API field names → DB column names (per migration Fix #6)
      const itemResult = await client.query(
        `INSERT INTO prescription_items (prescription_id, medicine, dose, frequency, duration)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [prescription.id, item.medication_name, item.dosage, item.frequency, item.duration]
      );
      createdItems.push(itemResult.rows[0]);
    }

    await client.query('COMMIT');
    ok(res, { ...prescription, items: createdItems }, 'Prescription created.', 201);
  } catch (error) {
    await client.query('ROLLBACK');
    fail(res, error.message, 'SERVER_ERROR', 500);
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────
// API 62 – Get Prescription PDF (BEFORE /:id)
// GET /api/prescriptions/:id/pdf
// ─────────────────────────────────────────────
router.get('/:id/pdf', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const prescResult = await pool.query(
      `SELECT pr.*, c.diagnosis,
              u.first_name || ' ' || u.last_name AS doctor_name,
              p.first_name || ' ' || p.last_name AS patient_name,
              p.birth_date, p.national_id
       FROM prescriptions pr
       JOIN consultations c ON c.id = pr.consultation_id
       JOIN users u ON u.id = pr.doctor_id
       JOIN emergency_visits ev ON ev.id = c.visit_id
       JOIN patients p ON p.id = ev.patient_id
       WHERE pr.id = $1`,
      [id]
    );

    if (prescResult.rows.length === 0) return fail(res, 'Prescription not found.', 'NOT_FOUND', 404);

    const itemsResult = await pool.query(
      'SELECT * FROM prescription_items WHERE prescription_id = $1',
      [id]
    );

    const presc = prescResult.rows[0];
    const items = itemsResult.rows;

    // Generate PDF
    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=prescription-${id}.pdf`);
    doc.pipe(res);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('CHU Hassan II - Urgences', { align: 'center' });
    doc.fontSize(14).font('Helvetica').text('ORDONNANCE MÉDICALE', { align: 'center' });
    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();

    // Patient info
    doc.fontSize(12).font('Helvetica-Bold').text('Informations Patient');
    doc.font('Helvetica').fontSize(11);
    doc.text(`Nom: ${presc.patient_name}`);
    doc.text(`Date de naissance: ${presc.birth_date ? new Date(presc.birth_date).toLocaleDateString('fr-FR') : 'N/A'}`);
    doc.text(`ID National: ${presc.national_id || 'N/A'}`);
    doc.text(`Date: ${new Date(presc.created_at).toLocaleDateString('fr-FR')}`);
    doc.moveDown();

    // Diagnosis
    if (presc.diagnosis) {
      doc.font('Helvetica-Bold').text('Diagnostic:');
      doc.font('Helvetica').text(presc.diagnosis);
      doc.moveDown();
    }

    // Items
    doc.font('Helvetica-Bold').text('Médicaments prescrits:');
    doc.moveDown(0.5);
    items.forEach((item, i) => {
      doc.font('Helvetica-Bold').fontSize(11).text(`${i + 1}. ${item.medicine}`);
      doc.font('Helvetica').fontSize(10);
      doc.text(`   Dose: ${item.dose || 'N/A'}`);
      doc.text(`   Fréquence: ${item.frequency || 'N/A'}`);
      doc.text(`   Durée: ${item.duration || 'N/A'}`);
      doc.moveDown(0.3);
    });

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();
    doc.font('Helvetica').fontSize(11).text(`Dr. ${presc.doctor_name}`, { align: 'right' });
    doc.text('Signature: ___________________', { align: 'right' });

    doc.end();
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

// ─────────────────────────────────────────────
// API 47 – Get Prescription by ID
// GET /api/prescriptions/:id
// ─────────────────────────────────────────────
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const prescResult = await pool.query(
      `SELECT pr.*,
              u.first_name || ' ' || u.last_name AS doctor_name,
              p.first_name || ' ' || p.last_name AS patient_name
       FROM prescriptions pr
       JOIN consultations c ON c.id = pr.consultation_id
       JOIN users u ON u.id = pr.doctor_id
       JOIN emergency_visits ev ON ev.id = c.visit_id
       JOIN patients p ON p.id = ev.patient_id
       WHERE pr.id = $1`,
      [id]
    );

    if (prescResult.rows.length === 0) return fail(res, 'Prescription not found.', 'NOT_FOUND', 404);

    const itemsResult = await pool.query(
      'SELECT * FROM prescription_items WHERE prescription_id = $1',
      [id]
    );

    ok(res, { ...prescResult.rows[0], items: itemsResult.rows }, 'Prescription retrieved.');
  } catch (error) {
    fail(res, error.message, 'SERVER_ERROR', 500);
  }
});

module.exports = router;
