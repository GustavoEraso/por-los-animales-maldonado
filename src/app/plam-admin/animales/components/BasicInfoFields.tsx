import { Animal } from '@/types';

interface BasicInfoFieldsProps {
  animal: Animal;
  formErrors: { name: boolean; description: boolean };
  handleChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => void;
  isLitter?: boolean;
  nameErrorMessage?: string;
  descriptionErrorMessage?: string;
}

/**
 * Form fields for basic animal information: name, description, gender, species,
 * life stage, and size. In litter mode, name and gender are hidden (managed per member).
 */
export default function BasicInfoFields({
  animal,
  formErrors,
  handleChange,
  isLitter = false,
  nameErrorMessage = 'Debes ingresar el nombre del animal.',
  descriptionErrorMessage = 'Falta una descripción.',
}: BasicInfoFieldsProps): React.ReactElement {
  return (
    <>
      {!isLitter && (
        <label className="flex flex-col font-bold gap-1">
          Nombre:
          {formErrors.name && (
            <div className="bg-signal text-paper-light text-sm rounded-2xl px-2">
              {nameErrorMessage}
            </div>
          )}
          <input
            className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2"
            type="text"
            name="name"
            value={animal.name}
            onChange={handleChange}
            required
          />
        </label>
      )}

      <label className="flex flex-col font-bold gap-1">
        Descripción:
        {formErrors.description && (
          <div className="bg-signal text-paper-light text-sm rounded-2xl px-2">
            {descriptionErrorMessage}
          </div>
        )}
        <textarea
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2 field-sizing-content"
          name="description"
          value={animal.description}
          onChange={handleChange}
        />
      </label>

      {!isLitter && (
        <label className="flex flex-col font-bold">
          Género:
          <select
            className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2"
            name="gender"
            value={animal.gender}
            onChange={handleChange}
          >
            <option value="macho">Macho</option>
            <option value="hembra">Hembra</option>
          </select>
        </label>
      )}

      <label className="flex flex-col font-bold">
        Especie:
        <select
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2"
          name="species"
          value={animal.species}
          onChange={handleChange}
        >
          <option value="perro">Perro</option>
          <option value="gato">Gato</option>
          <option value="otros">Otros</option>
        </select>
      </label>

      <label className="flex flex-col font-bold">
        Etapa de vida (edad):
        <select
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2"
          name="lifeStage"
          value={animal.lifeStage}
          onChange={handleChange}
        >
          <option value="cachorro">Cachorro</option>
          <option value="joven">Joven</option>
          <option value="adulto">Adulto</option>
        </select>
      </label>

      <label className="flex flex-col font-bold">
        Tamaño:
        <select
          className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2"
          name="size"
          value={animal.size}
          onChange={handleChange}
        >
          <option value="pequeño">Pequeño</option>
          <option value="mediano">Mediano</option>
          <option value="grande">Grande</option>
          <option value="no_se_sabe">No sé sabe</option>
        </select>
      </label>
    </>
  );
}
