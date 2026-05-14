const express = require('express');
const router = express.Router();
const reportService = require('../services/reportService');

router.get('/dashboard', (req, res) => {
  try {
    const dashboard = reportService.getDashboard();
    res.json({ success: true, data: dashboard });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/sales', (req, res) => {
  try {
    const report = reportService.getSalesReport(req.query.period);
    res.json({ success: true, data: report });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/products', (req, res) => {
  try {
    const report = reportService.getProductReport();
    res.json({ success: true, data: report });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/users', (req, res) => {
  try {
    const report = reportService.getUserReport();
    res.json({ success: true, data: report });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/notifications', (req, res) => {
  try {
    const report = reportService.getNotificationReport();
    res.json({ success: true, data: report });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/low-stock', (req, res) => {
  try {
    const threshold = req.query.threshold ? parseInt(req.query.threshold) : 10;
    const products = reportService.getLowStockProducts(threshold);
    res.json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
