import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PlanTrabajo } from '../types';
import { parseDuration, formatDurationTotal } from './durationParser';

export function exportPlanToPdf(plan: PlanTrabajo): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header background
  doc.setFillColor(30, 41, 59); // Slate 800
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title & Metadata
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('PLAN DE TRABAJO MENSUAL', 14, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Especialista: ${plan.especialista || 'No especificado'}`, 14, 20);
  doc.text(`Período (Mes): ${plan.mes || 'No especificado'}`, pageWidth - 80, 20);

  // Sub-header / metadata card
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(9);
  const nowStr = new Date().toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
  doc.text(`Generado: ${nowStr} | Schema v${plan.schemaVersion || 1}`, 14, 34);

  // Calculate total duration
  const totalDays = plan.tareas.reduce((acc, t) => acc + parseDuration(t.dia), 0);
  doc.text(`Total Tareas: ${plan.tareas.length} | Duración Total: ${formatDurationTotal(totalDays)}`, pageWidth - 14, 34, { align: 'right' });

  // Table columns & rows
  const tableHeaders = [['No', 'Especialista', 'Proyecto', 'Descripción de la Tarea', 'Días', 'Dependencia']];
  const tableData = plan.tareas.map((t, idx) => [
    (idx + 1).toString(),
    t.especialista || plan.especialista || '',
    t.proyecto || '',
    t.tarea || '',
    t.dia || '0',
    t.dependencia || '-'
  ]);

  autoTable(doc, {
    startY: 38,
    head: tableHeaders,
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      textColor: [30, 30, 30],
      fontSize: 10,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 45 },
      2: { cellWidth: 45 },
      3: { cellWidth: 'auto' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 35 },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  // Footer on all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `PlanTrabajo - Sistema de Gestión de Planes | Página ${i} de ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  // Save PDF
  const safeMes = (plan.mes || 'Mes').replace(/[^a-zA-Z0-9-_]/g, '_');
  const safeEsp = (plan.especialista || 'Especialista').replace(/[^a-zA-Z0-9-_]/g, '_');
  const filename = `Plan_${safeEsp}_${safeMes}.pdf`;
  doc.save(filename);
}
