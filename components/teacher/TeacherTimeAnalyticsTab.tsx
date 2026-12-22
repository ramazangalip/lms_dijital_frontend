"use client";
import React, { useState, useMemo, useEffect } from 'react';
import {
  Filter,
  Globe,
  Calendar,
  ClipboardList,
  Printer,
  ChevronDown,
} from 'lucide-react';
import { DepartmentItem, DEPARTMENT_MAP } from '@/components/types';

interface EngagementStat {
  student?: string;
  time?: string;
  seconds?: number;
}

interface ActivityDistItem {
  type: string;
  hours?: number;
  seconds?: number;
}

interface StudentRankItem {
  rank: number;
  student: string;
  time?: string;
  seconds?: number;
}

interface WeeklyTimeAnalysisItem {
  week_number: number;
  total_hours?: string;
  total_seconds?: number;
  max_engagement?: EngagementStat;
  min_engagement?: EngagementStat;
  activity_distribution?: ActivityDistItem[];
  student_list?: StudentRankItem[];
}

export interface SystemTimeAnalyticsData {
  max_engagement?: EngagementStat;
  min_engagement?: EngagementStat;
  activity_distribution?: ActivityDistItem[];
  weekly_analysis?: WeeklyTimeAnalysisItem[];
  raw_student_list?: StudentRankItem[];
}

interface TeacherTimeAnalyticsTabProps {
  systemTimeData: SystemTimeAnalyticsData | null;
  departments?: DepartmentItem[];
  timeDept: string;
  onTimeDeptChange: (dept: string) => void;
  systemTimeLoading: boolean;
}

/**
 * Saniye, saat sayısı veya "X Saat" metnini "X sa Y dk" / "Y dk" formatına çevirir.
 */
function formatSaDk(seconds?: number, timeStr?: string, hoursNum?: number): string {
  if (typeof seconds === 'number' && !isNaN(seconds)) {
    if (seconds <= 0) return '0 dk';
    if (seconds < 60) return '1 dk';
    const totalMins = Math.round(seconds / 60);
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
  }

  if (typeof timeStr === 'string' && timeStr.trim()) {
    if (timeStr.includes('dk')) return timeStr;
    const parsed = parseFloat(timeStr.replace(',', '.'));
    if (!isNaN(parsed)) {
      if (parsed <= 0) return '0 dk';
      const totalMins = Math.max(1, Math.round(parsed * 60));
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      return h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
    }
  }

  if (typeof hoursNum === 'number' && !isNaN(hoursNum)) {
    if (hoursNum <= 0) return '0 dk';
    const totalMins = Math.max(1, Math.round(hoursNum * 60));
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return h > 0 ? `${h} sa ${m} dk` : `${m} dk`;
  }

  return '0 dk';
}

/**
 * İlerleme çubuklarının oranını hesaplamak için toplam saniyeyi döndürür.
 */
function resolveSeconds(seconds?: number, timeStr?: string, hoursNum?: number): number {
  if (typeof seconds === 'number' && !isNaN(seconds)) {
    return Math.max(0, seconds);
  }
  if (typeof hoursNum === 'number' && !isNaN(hoursNum)) {
    return Math.max(0, Math.round(hoursNum * 3600));
  }
  if (typeof timeStr === 'string') {
    const parsed = parseFloat(timeStr.replace(',', '.'));
    if (!isNaN(parsed)) return Math.max(0, Math.round(parsed * 3600));
  }
  return 0;
}

export default function TeacherTimeAnalyticsTab({
  systemTimeData,
  departments,
  timeDept,
  onTimeDeptChange,
  systemTimeLoading,
}: TeacherTimeAnalyticsTabProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<'all' | number>('all');
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);

  const weeklyList = useMemo<WeeklyTimeAnalysisItem[]>(
    () => (Array.isArray(systemTimeData?.weekly_analysis) ? systemTimeData.weekly_analysis : []),
    [systemTimeData]
  );

  // Bölüm değiştiğinde seçili hafta yeni listede yoksa "Tüm Dönem"e dön
  useEffect(() => {
    if (selectedPeriod !== 'all') {
      const exists = weeklyList.some((w) => Number(w.week_number) === Number(selectedPeriod));
      if (!exists) {
        setSelectedPeriod('all');
      }
    }
  }, [weeklyList, selectedPeriod]);

  const activityList = useMemo<ActivityDistItem[]>(
    () => (Array.isArray(systemTimeData?.activity_distribution) ? systemTimeData.activity_distribution : []),
    [systemTimeData]
  );

  const maxActivitySeconds = useMemo(() => {
    const vals = activityList.map((a) => resolveSeconds(a.seconds, undefined, a.hours));
    return Math.max(...vals, 1);
  }, [activityList]);

  const activeRankingList = useMemo<StudentRankItem[]>(() => {
    if (selectedPeriod === 'all') {
      return Array.isArray(systemTimeData?.raw_student_list) ? systemTimeData.raw_student_list : [];
    }
    const matchedWeek = weeklyList.find((w) => Number(w.week_number) === Number(selectedPeriod));
    return Array.isArray(matchedWeek?.student_list) ? matchedWeek.student_list : [];
  }, [selectedPeriod, systemTimeData, weeklyList]);

  const selectedDeptName = useMemo(() => {
    if (timeDept === 'all') return 'Tüm Bölümler';
    const found = departments?.find((d) => d.key === timeDept);
    return found?.name || DEPARTMENT_MAP[timeDept] || timeDept;
  }, [departments, timeDept]);

  const exportRankingPDF = async () => {
    setPdfLoading(true);
    try {
      const { jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const fixTR = (str: string) =>
        !str
          ? ''
          : str
              .replace(/ı/g, 'i')
              .replace(/ş/g, 's')
              .replace(/ğ/g, 'g')
              .replace(/ç/g, 'c')
              .replace(/ö/g, 'o')
              .replace(/ü/g, 'u')
              .replace(/İ/g, 'I')
              .replace(/Ş/g, 'S')
              .replace(/Ğ/g, 'G')
              .replace(/Ç/g, 'C')
              .replace(/Ö/g, 'O')
              .replace(/Ü/g, 'U');

      const periodLabel =
        selectedPeriod === 'all' ? 'TUM DONEM (GENEL)' : `${selectedPeriod}. HAFTA`;

      doc.setFont('Helvetica', 'bold');
      doc.setFillColor(59, 7, 100);
      doc.rect(0, 0, 210, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13);
      doc.text(fixTR(`${selectedDeptName.toUpperCase()} - D2 ZAMAN ANALITIGI`), 14, 11);

      doc.setFontSize(9);
      doc.setFont('Helvetica', 'normal');
      doc.text(
        fixTR(
          `${periodLabel} KATILIM SIRALAMA LISTESI  |  Tarih: ${new Date().toLocaleDateString('tr-TR')}`
        ),
        14,
        19
      );

      const rows =
        activeRankingList.length > 0
          ? activeRankingList.map((r) => [
              `#${r.rank}`,
              fixTR((r.student || '').toUpperCase()),
              fixTR(formatSaDk(r.seconds, r.time)),
            ])
          : [['-', fixTR('Bu donem icin kayitli ogrenci verisi bulunmamaktadir.'), '-']];

      autoTable(doc, {
        startY: 32,
        head: [['SIRA', fixTR('ÖĞRENCİ ADI SOYADI'), fixTR('TOPLAM AKTİF SÜRE')]],
        body: rows,
        styles: {
          font: 'Helvetica',
          fontSize: 9,
          cellPadding: 3.5,
          textColor: [46, 16, 101],
        },
        headStyles: {
          fillColor: [59, 7, 100],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
        },
        columnStyles: {
          0: { cellWidth: 22, halign: 'center' },
          1: { cellWidth: 'auto' },
          2: { cellWidth: 42, halign: 'right', fontStyle: 'bold' },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 32, left: 14, right: 14, bottom: 15 },
      });

      const safeDept = fixTR(selectedDeptName).replace(/\s+/g, '_');
      const safePeriod = selectedPeriod === 'all' ? 'tum_donem' : `${selectedPeriod}_hafta`;
      doc.save(`D2_Zaman_Analitigi_${safeDept}_${safePeriod}.pdf`);
    } catch (err) {
      console.error('Zaman analitiği PDF oluşturulurken hata:', err);
      alert('PDF oluşturulurken bir hata oluştu.');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="animate-in slide-in-from-bottom-4 duration-500 space-y-6 pb-12 text-left font-roboto">
      {/* 1. ÜST BAŞLIK VE BÖLÜM FİLTRESİ KARTI */}
      <div className="bg-white px-6 py-5 md:px-8 md:py-6 rounded-[24px] shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex flex-col text-left">
          <div className="flex items-center gap-3">
            <span className="w-[4px] h-6 rounded-full bg-[#7c3aed] shrink-0" />
            <h2 className="text-lg md:text-[21px] font-black text-[#2e1065] uppercase tracking-tight leading-none">
              SİSTEM ZAMAN YÖNETİMİ VERİLERİ
            </h2>
          </div>
          <p className="text-[10px] italic font-bold uppercase tracking-[0.06em] text-slate-400 mt-1.5 pl-[16px]">
            ÖĞRENCİLERİN AKTİF KALMA SÜRELERİ VE MATERYAL DAĞILIM ANALİZLERİ
          </p>
        </div>

        <div className="bg-[#f8fafc] border border-slate-200/90 rounded-2xl px-3.5 py-2 flex items-center gap-2.5 w-full md:w-auto">
          <Filter size={15} className="text-[#7c3aed] shrink-0" />
          <div className="relative flex-1 md:flex-initial">
            <select
              value={timeDept}
              onChange={(e) => onTimeDeptChange(e.target.value)}
              aria-label="Bölüm Filtresi"
              className="appearance-none bg-white text-[11px] font-black uppercase text-[#1e1b4b] rounded-lg pl-3 pr-8 py-1.5 border border-slate-200 cursor-pointer outline-none w-full md:min-w-[230px]"
            >
              <option value="all">TÜM BÖLÜMLER</option>
              {departments && departments.length > 0
                ? departments.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.name.toUpperCase()}
                    </option>
                  ))
                : Object.entries(DEPARTMENT_MAP).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name.toUpperCase()}
                    </option>
                  ))}
            </select>
            <ChevronDown
              size={14}
              className="text-[#1e1b4b] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
            />
          </div>
        </div>
      </div>

      {systemTimeLoading ? (
        <div className="bg-white p-20 rounded-[24px] text-center space-y-4 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100">
          <div className="w-10 h-10 border-4 border-[#7c3aed] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-black uppercase tracking-widest text-slate-400">
            D2 Zaman Analitiği Verileri Hesaplanıyor...
          </p>
        </div>
      ) : (
        <>
          {/* 2. EN UZUN VE EN AZ SÜRE KALAN ÖĞRENCİ KARTLARI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* EN UZUN SÜRE KALAN */}
            <div className="bg-white rounded-[24px] px-7 py-6 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100 border-l-[6px] border-l-[#00c853] flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.07em] text-slate-400">
                  SİSTEMDE EN UZUN SÜRE KALAN ÖĞRENCİ
                </p>
                <h3 className="text-lg md:text-[20px] font-black uppercase tracking-tight text-[#2e1065] mt-1.5">
                  {systemTimeData?.max_engagement?.student || 'Veri Yok'}
                </h3>
              </div>

              <div className="my-5 border-t border-slate-100" />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.07em] text-slate-400">
                  TOPLAM AKTİF ÇALIŞMA
                </span>
                <span className="bg-[#dcfce7] text-[#15803d] text-[13px] font-black px-4 py-1.5 rounded-xl">
                  {formatSaDk(
                    systemTimeData?.max_engagement?.seconds,
                    systemTimeData?.max_engagement?.time
                  )}
                </span>
              </div>
            </div>

            {/* EN AZ SÜRE KALAN */}
            <div className="bg-white rounded-[24px] px-7 py-6 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100 border-l-[6px] border-l-[#ff6d00] flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.07em] text-slate-400">
                  SİSTEMDE EN AZ SÜRE KALAN ÖĞRENCİ
                </p>
                <h3 className="text-lg md:text-[20px] font-black uppercase tracking-tight text-[#2e1065] mt-1.5">
                  {systemTimeData?.min_engagement?.student || 'Veri Yok'}
                </h3>
              </div>

              <div className="my-5 border-t border-slate-100" />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.07em] text-slate-400">
                  TOPLAM AKTİF ÇALIŞMA
                </span>
                <span className="bg-[#ffedd5] text-[#ea580c] text-[13px] font-black px-4 py-1.5 rounded-xl">
                  {formatSaDk(
                    systemTimeData?.min_engagement?.seconds,
                    systemTimeData?.min_engagement?.time
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* 3. MATERYAL VE ETKİNLİK TÜRLERİNE GÖRE ZAMAN DAĞILIMLARI */}
          <div className="bg-white rounded-[24px] p-6 md:p-8 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-[3.5px] h-4 rounded-full bg-[#4f46e5] shrink-0" />
              <h3 className="text-xs md:text-[13px] font-black uppercase tracking-[0.04em] text-[#2e1065]">
                MATERYAL VE ETKİNLİK TÜRLERİNE GÖRE ZAMAN DAĞILIMLARI
              </h3>
            </div>

            {activityList.length > 0 ? (
              <div className="space-y-3">
                {activityList.map((act, idx) => {
                  const sec = resolveSeconds(act.seconds, undefined, act.hours);
                  const pct =
                    sec > 0
                      ? Math.max(3, Math.min(95, Math.round((sec / maxActivitySeconds) * 95)))
                      : 0;

                  return (
                    <div
                      key={idx}
                      className="bg-[#fcfcfd] border border-slate-100 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-6"
                    >
                      <span className="sm:w-52 shrink-0 text-xs md:text-[13px] font-bold text-[#1e1b4b]">
                        {act.type}
                      </span>

                      <div className="flex-1 h-2.5 md:h-3 bg-[#e5e7eb] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background:
                              'linear-gradient(90deg, #a855f7 0%, #6366f1 45%, #9333ea 100%)',
                          }}
                        />
                      </div>

                      <span className="sm:w-28 text-right shrink-0 text-xs md:text-[13px] font-black text-[#2e1065]">
                        {formatSaDk(act.seconds, undefined, act.hours)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs font-bold uppercase tracking-wider">
                Henüz materyal etkileşim süresi kaydedilmemiş.
              </div>
            )}
          </div>

          {/* 4. HAFTALIK ZAMAN VE KATILIM KIRILIM DETAYLARI */}
          <div className="bg-white rounded-[24px] p-6 md:p-8 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100">
            <div className="flex items-center gap-3 mb-6">
              <span className="w-[3.5px] h-4 rounded-full bg-[#e11d48] shrink-0" />
              <h3 className="text-xs md:text-[13px] font-black uppercase tracking-[0.04em] text-[#2e1065]">
                HAFTALIK ZAMAN VE KATILIM KIRILIM DETAYLARI
              </h3>
            </div>

            {weeklyList.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {weeklyList.map((wItem, wIdx) => {
                  const wActs = Array.isArray(wItem.activity_distribution)
                    ? wItem.activity_distribution
                    : [];
                  const weekMaxSec = Math.max(
                    ...wActs.map((a) => resolveSeconds(a.seconds, undefined, a.hours)),
                    1
                  );

                  return (
                    <div
                      key={wIdx}
                      className="bg-white rounded-[20px] p-5 border border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.03)] hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] transition-shadow"
                    >
                      {/* Hafta Kartı Üst Satır */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <span className="bg-[#3b0764] text-white text-[10px] font-black uppercase tracking-wider px-3.5 py-1 rounded-full">
                          {wItem.week_number}. HAFTA
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          Toplam:{' '}
                          <strong className="font-black text-[#2e1065]">
                            {formatSaDk(wItem.total_seconds, wItem.total_hours)}
                          </strong>
                        </span>
                      </div>

                      {/* En Çok / En Az Kalan Mini Kartları */}
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-[#f8fafc] rounded-xl px-3.5 py-2.5 border border-slate-100">
                          <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                            EN ÇOK KALAN
                          </p>
                          <p className="text-xs font-black text-[#1e1b4b] mt-0.5 truncate">
                            {wItem.max_engagement?.student || 'Veri Yok'}
                          </p>
                          <p className="text-[11px] font-black text-[#16a34a] mt-1">
                            {formatSaDk(
                              wItem.max_engagement?.seconds,
                              wItem.max_engagement?.time
                            )}
                          </p>
                        </div>

                        <div className="bg-[#f8fafc] rounded-xl px-3.5 py-2.5 border border-slate-100">
                          <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                            EN AZ KALAN
                          </p>
                          <p className="text-xs font-black text-[#1e1b4b] mt-0.5 truncate">
                            {wItem.min_engagement?.student || 'Veri Yok'}
                          </p>
                          <p className="text-[11px] font-black text-[#ea580c] mt-1">
                            {formatSaDk(
                              wItem.min_engagement?.seconds,
                              wItem.min_engagement?.time
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Haftalık Materyal Dağılımı */}
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.06em] text-slate-400 mb-2.5">
                          HAFTALIK MATERYAL DAĞILIMI
                        </p>

                        {wActs.length > 0 ? (
                          <div className="space-y-2.5">
                            {wActs.map((wAct, aIdx) => {
                              const wSec = resolveSeconds(wAct.seconds, undefined, wAct.hours);
                              const wPct =
                                wSec > 0
                                  ? Math.max(4, Math.min(100, Math.round((wSec / weekMaxSec) * 100)))
                                  : 0;

                              return (
                                <div key={aIdx}>
                                  <div className="flex items-center justify-between text-[11px] mb-1">
                                    <span className="font-semibold text-slate-600">{wAct.type}</span>
                                    <span className="font-black text-[#2e1065]">
                                      {formatSaDk(wAct.seconds, undefined, wAct.hours)}
                                    </span>
                                  </div>
                                  <div className="w-full h-[5px] bg-slate-200/80 rounded-full overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all duration-500"
                                      style={{
                                        width: `${wPct}%`,
                                        background:
                                          'linear-gradient(90deg, #a855f7 0%, #6366f1 50%, #7c3aed 100%)',
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400 font-semibold">
                            Materyal verisi bulunmuyor.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs font-bold uppercase tracking-wider">
                Henüz haftalık bazda kayıtlı analiz verisi bulunamadı.
              </div>
            )}
          </div>

          {/* 5. DÖNEM / HAFTA SEÇİM BAR'I */}
          <div className="bg-white rounded-[20px] px-4 py-3.5 shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedPeriod('all')}
              className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                selectedPeriod === 'all'
                  ? 'bg-[#3b0764] text-white shadow-md shadow-purple-900/20'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-[#2e1065]'
              }`}
            >
              <Globe
                size={13}
                className={selectedPeriod === 'all' ? 'text-sky-300' : 'text-slate-400'}
              />
              <span>TÜM DÖNEM (GENEL)</span>
            </button>

            {weeklyList.map((wItem) => {
              const isSelected = Number(selectedPeriod) === Number(wItem.week_number);
              return (
                <button
                  key={wItem.week_number}
                  type="button"
                  onClick={() => setSelectedPeriod(Number(wItem.week_number))}
                  className={`px-3.5 py-2 rounded-full text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#3b0764] text-white shadow-md shadow-purple-900/20'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-[#2e1065]'
                  }`}
                >
                  <Calendar
                    size={12}
                    className={isSelected ? 'text-purple-200' : 'text-indigo-400'}
                  />
                  <span>{wItem.week_number}. HAFTA</span>
                </button>
              );
            })}
          </div>

          {/* 6. GENEL KATILIM SIRALAMA LİSTESİ TABLOSU */}
          <div className="bg-white rounded-[24px] shadow-[0_6px_28px_rgba(15,23,42,0.06)] border border-slate-100 overflow-hidden">
            <div className="px-6 md:px-8 py-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <ClipboardList size={16} className="text-slate-500 shrink-0" />
                <h3 className="text-xs md:text-[13px] font-black uppercase tracking-[0.04em] text-[#2e1065]">
                  {selectedPeriod === 'all'
                    ? 'GENEL KATILIM SIRALAMA LİSTESİ'
                    : `${selectedPeriod}. HAFTA KATILIM SIRALAMA LİSTESİ`}
                </h3>
              </div>

              <button
                type="button"
                onClick={exportRankingPDF}
                disabled={pdfLoading}
                className="bg-[#3b0764] hover:bg-[#4c1d95] text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <Printer size={13} />
                <span>{pdfLoading ? 'HAZIRLANIYOR...' : 'PDF AL'}</span>
              </button>
            </div>

            {activeRankingList.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-[#3b0764] text-white">
                      <th className="px-6 md:px-8 py-3.5 text-[10px] font-black uppercase tracking-wider w-24">
                        SIRA
                      </th>
                      <th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-wider">
                        ÖĞRENCİ ADI SOYADI
                      </th>
                      <th className="px-6 md:px-8 py-3.5 text-[10px] font-black uppercase tracking-wider text-right">
                        TOPLAM AKTİF SÜRE
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeRankingList.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 md:px-8 py-3.5">
                          <span className="inline-flex items-center justify-center bg-slate-100 text-slate-400 font-black text-[10px] px-2.5 py-1 rounded-md">
                            #{row.rank}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-black uppercase text-[#2e1065]">
                            {row.student}
                          </span>
                        </td>
                        <td className="px-6 md:px-8 py-3.5 text-right">
                          <span className="inline-flex items-center justify-center bg-gradient-to-r from-[#7c3aed] to-[#9333ea] text-white font-black text-[11px] px-4 py-1 rounded-full min-w-[78px] shadow-sm">
                            {formatSaDk(row.seconds, row.time)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center border-t border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                Seçili dönem için kayıtlı öğrenci süresi bulunmamaktadır.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
