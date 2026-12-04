import mammoth from 'mammoth';
import { PlanTrabajo, TareaItem } from '../types';
import { parseDuration } from '../utils/durationParser';

export async function parseDocxPlan(file: File): Promise<PlanTrabajo> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  const text = result.value || '';
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const currentMonthName = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date());
  let mes = `${currentMonthName.charAt(0).toLocaleUpperCase('es-ES') + currentMonthName.slice(1)} ${new Date().getFullYear()}`;
  let especialista = '';
  const tareas: TareaItem[] = [];

  let currentProject = 'Tareas Generales';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (/^mes\s*:/i.test(line)) {
      const parts = line.split(':');
      if (parts[1]) mes = parts[1].trim();
      continue;
    }
    if (/^especialista\s*:/i.test(line)) {
      const parts = line.split(':');
      if (parts[1]) especialista = parts[1].trim();
      continue;
    }

    // Detect table rows in markdown/text dump or table structure
    // Columns: No | Especialista | Proyecto | Tareas [Descripción.] | Dia | Dependencia
    // In extracted mammoth text, table cells often appear on consecutive lines or pipe-separated.
    if (line.includes('|')) {
      const cols = line.split('|').map(c => c.trim()).filter(Boolean);
      if (cols.length >= 2 && !/no|especialista|proyecto|tareas|dia|dependencia/i.test(cols[0])) {
        // Parse row data
        // Depending on column offset:
        let proj = '';
        let desc = '';
        let diaStr = '1';
        let dep = 'Ninguna';

        if (cols.length >= 5) {
          // e.g. [No, Esp, Proyecto, Tarea, Dia, Dep] or [Esp, Proyecto, Tarea, Dia]
          const possibleProj = cols[cols.length >= 6 ? 2 : 1];
          const possibleDesc = cols[cols.length >= 6 ? 3 : 2];
          const possibleDia = cols[cols.length >= 6 ? 4 : cols.length - 2];
          const possibleDep = cols[cols.length >= 6 ? 5 : cols.length - 1];

          if (possibleProj && !/^\d+$/.test(possibleProj)) {
            currentProject = possibleProj;
          }
          desc = possibleDesc || possibleProj || '';
          if (possibleDia && /\d/.test(possibleDia)) diaStr = possibleDia;
          if (possibleDep && !/^\d+$/.test(possibleDep)) dep = possibleDep;
        } else if (cols.length === 2) {
          desc = cols[0];
          diaStr = cols[1];
        } else {
          desc = cols.join(' ');
        }

        if (desc && !/tareas|proyecto|especialista/i.test(desc)) {
          tareas.push({
            id: 't_docx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            no: tareas.length + 1,
            especialista: especialista || 'Especialista',
            proyecto: currentProject || 'Tareas Generales',
            tarea: desc,
            dia: diaStr || '1',
            dependencia: dep || 'Ninguna',
          });
        }
      }
    } else {
      // Heuristic parsing for plain text dumps without pipes
      // Check if line matches known project names or task lines
      if (/centro fidel castro|aduana|editor|añojo|broa|dron|tareas internas|asesoría|instalación/i.test(line)) {
        if (/tareas internas|centro fidel castro|aduana|editor|añojo|broa|dron/i.test(line) && line.length < 40) {
          currentProject = line;
        } else {
          tareas.push({
            id: 't_docx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
            no: tareas.length + 1,
            especialista: especialista || 'Especialista',
            proyecto: currentProject || 'Tareas Generales',
            tarea: line,
            dia: '1',
            dependencia: 'Ninguna',
          });
        }
      }
    }
  }

  // Fallback if structured table parsing found nothing but text exists
  if (tareas.length === 0 && text.length > 20) {
    const paragraphs = text.split(/\r?\n/).map(p => p.trim()).filter(p => p.length > 3);
    for (const p of paragraphs) {
      if (/^#|mes:|especialista:|chequeo:/i.test(p)) continue;
      tareas.push({
        id: 't_docx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        no: tareas.length + 1,
        especialista: especialista || 'Especialista',
        proyecto: 'Tareas Generales',
        tarea: p,
        dia: '1',
        dependencia: 'Ninguna',
      });
    }
  }

  return {
    schemaVersion: 1,
    mes,
    especialista: especialista || 'Especialista',
    status: undefined,
    comments: [],
    tareas,
  };
}
