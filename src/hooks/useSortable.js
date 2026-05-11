import { useState, useMemo } from 'react';

/**
 * Hook reutilizável de ordenação para tabelas.
 *
 * @param {object[]} data        - Array de dados a ordenar
 * @param {string}   defaultField - Campo padrão de ordenação
 * @param {boolean}  defaultAsc   - Direção padrão (true = crescente)
 * @returns {{ sorted, sortField, sortAsc, handleSort }}
 */
export function useSortable(data, defaultField = 'key', defaultAsc = true) {
  const [sortField, setSortField] = useState(defaultField);
  const [sortAsc,   setSortAsc]   = useState(defaultAsc);

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(v => !v);
    else { setSortField(field); setSortAsc(false); }
  };

  const sorted = useMemo(() => {
    return [...data].sort((a, b) => {
      let va = a[sortField] ?? 0;
      let vb = b[sortField] ?? 0;
      if (typeof va === 'string') {
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortAsc ? va - vb : vb - va;
    });
  }, [data, sortField, sortAsc]);

  return { sorted, sortField, sortAsc, handleSort };
}
