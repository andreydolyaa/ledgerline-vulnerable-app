import mongoose from 'mongoose';
import { Invoice } from '../../models/invoice.model.js';

const GROUP_KEYS = {
  month: { $dateToString: { format: '%Y-%m', date: '$paidAt' } },
  client: '$clientId',
};

export async function revenueReport(tenantId, { from, to, groupBy }) {
  const rows = await Invoice.aggregate([
    {
      $match: {
        tenantId: new mongoose.Types.ObjectId(tenantId),
        status: 'paid',
        paidAt: { $gte: from, $lte: to },
      },
    },
    {
      $group: {
        _id: { key: GROUP_KEYS[groupBy], currency: '$currency' },
        totalCents: { $sum: '$amountPaidCents' },
        invoices: { $sum: 1 },
      },
    },
    { $sort: { '_id.key': 1 } },
  ]);

  return {
    from,
    to,
    groupBy,
    rows: rows.map(({ _id, totalCents, invoices }) => ({
      key: _id.key,
      currency: _id.currency,
      totalCents,
      invoices,
    })),
  };
}
