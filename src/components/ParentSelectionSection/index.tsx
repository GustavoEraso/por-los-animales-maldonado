'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { Animal } from '@/types';
import { fetchAnimals } from '@/lib/fetchAnimal';
import ParentSelectorModal from '@/components/ParentSelectorModal';
import { logger } from '@/lib/logger';

interface ParentSelectionSectionProps {
  /** Currently selected mother ID */
  motherId: string;
  /** Currently selected father ID */
  fatherId: string;
  /** Callback when mother is selected */
  onMotherSelect: (id: string) => void;
  /** Callback when father is selected */
  onFatherSelect: (id: string) => void;
  /** Animal IDs to exclude from the selector (e.g. the animal being edited/created) */
  excludeIds?: string[];
}

/**
 * Displays selected mother/father cards with buttons to open the parent selector modal.
 * Shows a mini card preview when a parent is selected, or a placeholder button otherwise.
 */
export default function ParentSelectionSection({
  motherId,
  fatherId,
  onMotherSelect,
  onFatherSelect,
  excludeIds = [],
}: ParentSelectionSectionProps): React.ReactElement {
  const [motherAnimal, setMotherAnimal] = useState<Animal | null>(null);
  const [fatherAnimal, setFatherAnimal] = useState<Animal | null>(null);
  const [modalOpen, setModalOpen] = useState<'mother' | 'father' | null>(null);

  // Fetch mother data when motherId changes
  useEffect(() => {
    const load = async (): Promise<void> => {
      if (!motherId) {
        setMotherAnimal(null);
        return;
      }
      try {
        const result = await fetchAnimals({ id: motherId });
        if (Array.isArray(result) && result.length > 0) {
          setMotherAnimal(result[0]);
        }
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_MOTHER_ANIMAL_ERROR',
          message: 'Error fetching mother animal:',
          data: error,
        });
      }
    };
    load();
  }, [motherId]);

  // Fetch father data when fatherId changes
  useEffect(() => {
    const load = async (): Promise<void> => {
      if (!fatherId) {
        setFatherAnimal(null);
        return;
      }
      try {
        const result = await fetchAnimals({ id: fatherId });
        if (Array.isArray(result) && result.length > 0) {
          setFatherAnimal(result[0]);
        }
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_FATHER_ANIMAL_ERROR',
          message: 'Error fetching father animal:',
          data: error,
        });
      }
    };
    load();
  }, [fatherId]);

  return (
    <section className="bg-paper p-4 rounded-2xl flex flex-col gap-3">
      <h3 className="font-semibold text-center">Padres (opcional)</h3>
      <div className="grid grid-cols-2 gap-4">
        {/* Mother */}
        <div className="flex flex-col items-center gap-2">
          <span className="font-bold text-sm">Madre</span>
          {motherAnimal ? (
            <div className="flex flex-col items-center gap-1 bg-paper-light rounded-2xl p-2 shadow w-full">
              <Image
                src={motherAnimal.images?.[0]?.imgUrl || '/logo300.webp'}
                alt={motherAnimal.images?.[0]?.imgAlt || motherAnimal.name}
                width={80}
                height={80}
                className="w-20 h-20 object-cover rounded-2xl"
              />
              <p className="font-semibold text-sm text-center truncate w-full">
                {motherAnimal.name}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setModalOpen('mother')}
                  className="text-green-forest text-xs hover:underline"
                >
                  Cambiar
                </button>
                <button
                  type="button"
                  onClick={() => onMotherSelect('')}
                  className="text-signal text-xs hover:underline"
                >
                  Quitar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setModalOpen('mother')}
              className="w-full py-4 border-2 border-dashed border-ink/15 rounded-2xl text-ink/60 hover:border-green-forest hover:text-ink transition text-sm"
            >
              Seleccionar madre
            </button>
          )}
        </div>

        {/* Father */}
        <div className="flex flex-col items-center gap-2">
          <span className="font-bold text-sm">Padre</span>
          {fatherAnimal ? (
            <div className="flex flex-col items-center gap-1 bg-paper-light rounded-2xl p-2 shadow w-full">
              <Image
                src={fatherAnimal.images?.[0]?.imgUrl || '/logo300.webp'}
                alt={fatherAnimal.images?.[0]?.imgAlt || fatherAnimal.name}
                width={80}
                height={80}
                className="w-20 h-20 object-cover rounded-2xl"
              />
              <p className="font-semibold text-sm text-center truncate w-full">
                {fatherAnimal.name}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setModalOpen('father')}
                  className="text-green-forest text-xs hover:underline"
                >
                  Cambiar
                </button>
                <button
                  type="button"
                  onClick={() => onFatherSelect('')}
                  className="text-signal text-xs hover:underline"
                >
                  Quitar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setModalOpen('father')}
              className="w-full py-4 border-2 border-dashed border-ink/15 rounded-2xl text-ink/60 hover:border-green-forest hover:text-ink transition text-sm"
            >
              Seleccionar padre
            </button>
          )}
        </div>
      </div>

      {/* Modals */}
      <ParentSelectorModal
        isOpen={modalOpen === 'mother'}
        onClose={() => setModalOpen(null)}
        onSelect={onMotherSelect}
        gender="hembra"
        selectedId={motherId}
        excludeIds={excludeIds}
        label="Seleccionar madre"
      />
      <ParentSelectorModal
        isOpen={modalOpen === 'father'}
        onClose={() => setModalOpen(null)}
        onSelect={onFatherSelect}
        gender="macho"
        selectedId={fatherId}
        excludeIds={excludeIds}
        label="Seleccionar padre"
      />
    </section>
  );
}
