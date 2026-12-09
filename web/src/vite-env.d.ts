/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'lunar-javascript' {
  export interface DaYunInstance {
    getGanZhi(): string;
    getStartAge(): number;
    getEndAge(): number;
    getStartYear(): number;
    getEndYear(): number;
  }
  export interface YunInstance {
    isForward(): boolean;
    getStartYear(): number;
    getDaYun(n?: number): DaYunInstance[];
  }
  export interface EightCharInstance {
    setSect(sect: number): void;
    getYear(): string;
    getYearGan(): string;
    getYearZhi(): string;
    getMonth(): string;
    getMonthGan(): string;
    getMonthZhi(): string;
    getDay(): string;
    getDayGan(): string;
    getDayZhi(): string;
    getTime(): string;
    getTimeGan(): string;
    getTimeZhi(): string;
    getYun(gender: number, sect?: number): YunInstance;
  }
  export interface LunarMonthInstance {
    getDayCount(): number;
  }
  export class LunarYear {
    static fromYear(year: number): LunarYear;
    getLeapMonth(): number;
    getMonth(month: number): LunarMonthInstance | null;
  }
  export class Solar {
    static fromYmdHms(y: number, m: number, d: number, h: number, min: number, s: number): Solar;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getHour(): number;
    getMinute(): number;
    getSecond(): number;
    getLunar(): Lunar;
  }
  export class Lunar {
    static fromYmdHms(y: number, m: number, d: number, h: number, min: number, s: number): Lunar;
    getSolar(): Solar;
    getYear(): number;
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getDayGan(): string;
    getDayZhi(): string;
    getDayNaYin(): string;
    getDayPositionCaiDesc(): string;
    getDayPositionXiDesc(): string;
    getDayYi(): string[];
    getDayJi(): string[];
    getDayChongDesc(): string;
    getDaySha(): string;
    getEightChar(): EightCharInstance;
  }
}

