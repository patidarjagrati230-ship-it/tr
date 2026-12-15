import { Candle } from '../models/Candle.js';
import { SYMBOLS } from '../config/env.js';

const HOUR = 3600 * 1000;

export const floorToHour = (ms) => Math.floor(ms / HOUR) * HOUR;

export async function rollupHourly({ symbol, from, to }) {
  await Candle.aggregate([
    {
      $match: {
        symbol,
        interval: '1m',
        openTime: {
          $gte: new Date(from),
          $lt: new Date(to)
        }
      }
    },
    { $sort: { openTime: 1 } },
    {
      $group: {
        _id: { $dateTrunc: { date: '$openTime', unit: 'hour' } },
        o: { $first: '$o' },
        h: { $max: '$h' },
        l: { $min: '$l' },
        c: { $last: '$c' },
        v: { $sum: '$v' },
        n: { $sum: 1 }
      }
    },
    { $match: { n: { $gte: 55 } } },
    {
      $project: {
        _id: 0,
        symbol: { $literal: symbol },
        interval: { $literal: '1h' },
        openTime: '$_id',
        o: 1,
        h: 1,
        l: 1,
        c: 1,
        v: 1
      }
    },
    {
      $merge: {
        into: 'candles',
        on: ['symbol', 'interval', 'openTime'],
        whenMatched: 'replace',
        whenNotMatched: 'insert'
      }
    }
  ]);
}

export async function rollupAll(lookbackHours = 48) {
  const to = floorToHour(Date.now());
  const from = to - lookbackHours * HOUR;

  for (const symbol of SYMBOLS) {
    await rollupHourly({ symbol, from, to });
  }
}
