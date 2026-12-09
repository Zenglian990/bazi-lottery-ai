import type { DrawRecord, LotteryCode, PrizeCheckResult } from '../types/domain';

/**
 * 纯 TypeScript 中国四大官方彩种精准自动对奖引擎（与 Android PrizeChecker.kt 100% 一致）。
 */
export function checkTicketPrize(
  lotteryType: LotteryCode,
  ticketPrimary: (string | number)[],
  ticketSecondary: (string | number)[],
  draw: DrawRecord
): PrizeCheckResult {
  const tp = ticketPrimary.map((x) => parseInt(String(x).trim(), 10)).filter((n) => !Number.isNaN(n));
  const ts = ticketSecondary.map((x) => parseInt(String(x).trim(), 10)).filter((n) => !Number.isNaN(n));
  const dp = draw.primary_numbers.map((x) => parseInt(String(x).trim(), 10)).filter((n) => !Number.isNaN(n));
  const ds = (draw.secondary_numbers || [])
    .map((x) => parseInt(String(x).trim(), 10))
    .filter((n) => !Number.isNaN(n));

  switch (lotteryType) {
    case 'ssq':
      return checkSsq(tp, ts, dp, ds, draw);
    case 'dlt':
      return checkDlt(tp, ts, dp, ds, draw);
    case 'fc3d':
      return checkFc3d(tp, dp, draw);
    case 'qxc':
      return checkQxc(tp, ts, dp, ds, draw);
  }
}

function checkSsq(
  ticketRed: number[],
  ticketBlue: number[],
  drawRed: number[],
  drawBlue: number[],
  draw: DrawRecord
): PrizeCheckResult {
  const redSet = new Set(drawRed);
  const blueSet = new Set(drawBlue);
  const matchedPrimaryIndices = ticketRed.reduce<number[]>((acc, n, i) => {
    if (redSet.has(n)) acc.push(i);
    return acc;
  }, []);
  const matchedSecondaryIndices = ticketBlue.reduce<number[]>((acc, n, i) => {
    if (blueSet.has(n)) acc.push(i);
    return acc;
  }, []);
  const r = matchedPrimaryIndices.length;
  const b = matchedSecondaryIndices.length;

  let prizeLevel = '未中奖';
  let referencePrize = '0 元';
  if (r === 6 && b === 1) {
    prizeLevel = '一等奖';
    referencePrize = '浮动最高 1000 万元';
  } else if (r === 6 && b === 0) {
    prizeLevel = '二等奖';
    referencePrize = '浮动大奖';
  } else if (r === 5 && b === 1) {
    prizeLevel = '三等奖';
    referencePrize = '3,000 元';
  } else if ((r === 5 && b === 0) || (r === 4 && b === 1)) {
    prizeLevel = '四等奖';
    referencePrize = '200 元';
  } else if ((r === 4 && b === 0) || (r === 3 && b === 1)) {
    prizeLevel = '五等奖';
    referencePrize = '10 元';
  } else if (b === 1) {
    prizeLevel = '六等奖';
    referencePrize = '5 元';
  }

  return {
    issue: draw.issue,
    drawDate: draw.draw_date,
    isWon: prizeLevel !== '未中奖',
    prizeLevel,
    referencePrize,
    primaryHitCount: r,
    secondaryHitCount: b,
    matchedPrimaryIndices,
    matchedSecondaryIndices,
  };
}

function checkDlt(
  ticketFront: number[],
  ticketBack: number[],
  drawFront: number[],
  drawBack: number[],
  draw: DrawRecord
): PrizeCheckResult {
  const frontSet = new Set(drawFront);
  const backSet = new Set(drawBack);
  const matchedPrimaryIndices = ticketFront.reduce<number[]>((acc, n, i) => {
    if (frontSet.has(n)) acc.push(i);
    return acc;
  }, []);
  const matchedSecondaryIndices = ticketBack.reduce<number[]>((acc, n, i) => {
    if (backSet.has(n)) acc.push(i);
    return acc;
  }, []);
  const f = matchedPrimaryIndices.length;
  const b = matchedSecondaryIndices.length;

  let prizeLevel = '未中奖';
  let referencePrize = '0 元';
  if (f === 5 && b === 2) {
    prizeLevel = '一等奖';
    referencePrize = '浮动最高 1000 万元';
  } else if (f === 5 && b === 1) {
    prizeLevel = '二等奖';
    referencePrize = '浮动大奖';
  } else if (f === 5 && b === 0) {
    prizeLevel = '三等奖';
    referencePrize = '10,000 元';
  } else if (f === 4 && b === 2) {
    prizeLevel = '四等奖';
    referencePrize = '3,000 元';
  } else if (f === 4 && b === 1) {
    prizeLevel = '五等奖';
    referencePrize = '300 元';
  } else if (f === 3 && b === 2) {
    prizeLevel = '六等奖';
    referencePrize = '200 元';
  } else if (f === 4 && b === 0) {
    prizeLevel = '七等奖';
    referencePrize = '100 元';
  } else if ((f === 3 && b === 1) || (f === 2 && b === 2)) {
    prizeLevel = '八等奖';
    referencePrize = '15 元';
  } else if (
    (f === 3 && b === 0) ||
    (f === 2 && b === 1) ||
    (f === 1 && b === 2) ||
    (f === 0 && b === 2)
  ) {
    prizeLevel = '九等奖';
    referencePrize = '5 元';
  }

  return {
    issue: draw.issue,
    drawDate: draw.draw_date,
    isWon: prizeLevel !== '未中奖',
    prizeLevel,
    referencePrize,
    primaryHitCount: f,
    secondaryHitCount: b,
    matchedPrimaryIndices,
    matchedSecondaryIndices,
  };
}

function checkFc3d(
  ticketDigits: number[],
  drawDigits: number[],
  draw: DrawRecord
): PrizeCheckResult {
  if (ticketDigits.length !== 3 || drawDigits.length !== 3) {
    return {
      issue: draw.issue,
      drawDate: draw.draw_date,
      isWon: false,
      prizeLevel: '未中奖',
      referencePrize: '0 元',
      primaryHitCount: 0,
      secondaryHitCount: 0,
      matchedPrimaryIndices: [],
      matchedSecondaryIndices: [],
    };
  }
  const positionalMatched: number[] = [];
  for (let i = 0; i < 3; i++) {
    if (ticketDigits[i] === drawDigits[i]) positionalMatched.push(i);
  }
  const exactMatch = positionalMatched.length === 3;
  const sortedTicket = [...ticketDigits].sort((a, b) => a - b);
  const sortedDraw = [...drawDigits].sort((a, b) => a - b);
  const sortedMatch = sortedTicket.every((v, idx) => v === sortedDraw[idx]);
  const distinctCount = new Set(drawDigits).size;

  let prizeLevel = '未中奖';
  let referencePrize = '0 元';
  let matchedPrimaryIndices = positionalMatched;

  if (exactMatch) {
    prizeLevel = '直选中奖';
    referencePrize = '1,040 元';
    matchedPrimaryIndices = [0, 1, 2];
  } else if (sortedMatch && distinctCount === 2) {
    prizeLevel = '组选三命中';
    referencePrize = '346 元';
    matchedPrimaryIndices = [0, 1, 2];
  } else if (sortedMatch && distinctCount === 3) {
    prizeLevel = '组选六命中';
    referencePrize = '173 元';
    matchedPrimaryIndices = [0, 1, 2];
  }

  return {
    issue: draw.issue,
    drawDate: draw.draw_date,
    isWon: prizeLevel !== '未中奖',
    prizeLevel,
    referencePrize,
    primaryHitCount: sortedMatch ? 3 : positionalMatched.length,
    secondaryHitCount: 0,
    matchedPrimaryIndices,
    matchedSecondaryIndices: [],
  };
}

function checkQxc(
  ticketFront: number[],
  ticketLast: number[],
  drawFront: number[],
  drawLast: number[],
  draw: DrawRecord
): PrizeCheckResult {
  const frontCount = Math.min(ticketFront.length, drawFront.length);
  const matchedPrimaryIndices: number[] = [];
  for (let i = 0; i < frontCount; i++) {
    if (ticketFront[i] === drawFront[i]) matchedPrimaryIndices.push(i);
  }
  const matchedSecondaryIndices =
    ticketLast.length > 0 && drawLast.length > 0 && ticketLast[0] === drawLast[0] ? [0] : [];

  const f = matchedPrimaryIndices.length;
  const b = matchedSecondaryIndices.length;

  let prizeLevel = '未中奖';
  let referencePrize = '0 元';
  if (f === 6 && b === 1) {
    prizeLevel = '一等奖';
    referencePrize = '浮动最高 500 万元';
  } else if (f === 6 && b === 0) {
    prizeLevel = '二等奖';
    referencePrize = '浮动大奖';
  } else if (f === 5 && b === 1) {
    prizeLevel = '三等奖';
    referencePrize = '3,000 元';
  } else if ((f === 5 && b === 0) || (f === 4 && b === 1)) {
    prizeLevel = '四等奖';
    referencePrize = '500 元';
  } else if ((f === 4 && b === 0) || (f === 3 && b === 1)) {
    prizeLevel = '五等奖';
    referencePrize = '30 元';
  } else if (
    (f === 3 && b === 0) ||
    (f === 2 && b === 1) ||
    (f === 1 && b === 1) ||
    (f === 0 && b === 1)
  ) {
    prizeLevel = '六等奖';
    referencePrize = '5 元';
  }

  return {
    issue: draw.issue,
    drawDate: draw.draw_date,
    isWon: prizeLevel !== '未中奖',
    prizeLevel,
    referencePrize,
    primaryHitCount: f,
    secondaryHitCount: b,
    matchedPrimaryIndices,
    matchedSecondaryIndices,
  };
}
