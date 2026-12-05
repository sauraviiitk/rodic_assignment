const mongoose = require('mongoose');

/**
 * Variant C: "Overdue" counts working days, skipping Sundays and a holiday
 * list stored in the database. Holidays are stored as calendar dates (UTC
 * midnight) so they are stable regardless of server timezone.
 */
const holidaySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true, unique: true },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Holiday', holidaySchema);
