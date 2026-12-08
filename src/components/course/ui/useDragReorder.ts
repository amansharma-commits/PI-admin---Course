import { useState } from 'react';
import type { DragEvent } from 'react';

/** Moves the item at `from` to position `to` (returns a new array). */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

/**
 * Native HTML5 drag-and-drop reordering for one list. Only the drag handle is
 * draggable (so inputs and text inside rows stay selectable); the whole row is
 * used as the drag image and every row is a drop target. Keyboard users get
 * the same result through "Move up / Move down" actions.
 *
 * `group` keeps nested lists (chapters inside modules) from accepting each
 * other's drops.
 */
export function useDragReorder(group: string, onMove: (from: number, to: number) => void) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const mime = `application/x-pi-${group}`;

  const reset = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  const handleProps = (index: number) => ({
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.stopPropagation();
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData(mime, String(index));
      const row = event.currentTarget.closest('li');
      if (row) event.dataTransfer.setDragImage(row, 24, 20);
      setDragIndex(index);
    },
    onDragEnd: reset,
  });

  const itemProps = (index: number) => ({
    'data-dragging': dragIndex === index || undefined,
    'data-drop-target':
      overIndex === index && dragIndex !== null && dragIndex !== index ? (dragIndex < index ? 'after' : 'before') : undefined,
    onDragOver: (event: DragEvent) => {
      if (dragIndex === null || !event.dataTransfer.types.includes(mime)) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      if (overIndex !== index) setOverIndex(index);
    },
    onDrop: (event: DragEvent) => {
      if (dragIndex === null || !event.dataTransfer.types.includes(mime)) return;
      event.preventDefault();
      event.stopPropagation();
      if (dragIndex !== index) onMove(dragIndex, index);
      reset();
    },
  });

  return { itemProps, handleProps, dragging: dragIndex !== null };
}
