import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { AnimalTransactionType, PrivateInfoType, UserType } from '@/types';
import { FIELD_ERROR_MESSAGES, FormErrors } from '../crear/constants';
import { createTimestamp } from '@/lib/dateUtils';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { logger } from '@/lib/logger';

interface PrivateInfoFieldsProps {
  privateInfo: PrivateInfoType;
  formErrors: FormErrors;
  contacts: { type: 'celular' | 'email' | 'other'; value: string | number }[];
  setContacts: React.Dispatch<
    React.SetStateAction<{ type: 'celular' | 'email' | 'other'; value: string | number }[]>
  >;
  setPrivateInfo: React.Dispatch<React.SetStateAction<PrivateInfoType>>;
  setTransaction: React.Dispatch<React.SetStateAction<AnimalTransactionType>>;
  handlePrivateInfoChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => void;
  formatMillisForInputDate: (millis: number) => string;
}

/**
 * Form fields for private animal information: case manager, contacts,
 * start date, vaccinations, medical conditions, and notes.
 */
export default function PrivateInfoFields({
  privateInfo,
  formErrors,
  contacts,
  setContacts,
  setPrivateInfo,
  setTransaction,
  handlePrivateInfoChange,
  formatMillisForInputDate,
}: PrivateInfoFieldsProps): React.ReactElement {
  const { checkIsAdmin } = useAuth();
  const isAdmin = checkIsAdmin();
  const [users, setUsers] = useState<UserType[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);
  const [showOtherCaseManager, setShowOtherCaseManager] = useState(
    !!privateInfo.caseManager?.length && !privateInfo.caseManager[0].includes('@')
  );

  useEffect(() => {
    const fetchUsers = async () => {
      setUsersLoading(true);
      try {
        const data = await getFirestoreData({
          currentCollection: 'authorizedEmails',
        });
        setUsers(data as UserType[]);
      } catch (error) {
        logger({
          level: 'error',
          code: 'FETCH_USERS_ERROR',
          message: 'Error fetching users for case manager:',
          data: error,
        });
      } finally {
        setUsersLoading(false);
      }
    };
    fetchUsers();
  }, []);

  return (
    <section className="flex flex-col gap-4 bg-paper p-2 rounded-2xl">
      <h3 className="font-semibold text-center">Datos privados del Animal</h3>
      {isAdmin && (
        <label className="flex flex-col font-bold gap-1">
          Responsable:
          {usersLoading ? (
            <p className="text-xs text-ink/50 py-1 font-normal">Cargando...</p>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUsersOpen(!usersOpen)}
                className="w-full p-2 border-2 border-green-dark bg-paper-light rounded-2xl text-left flex items-center justify-between font-normal"
              >
                <span>
                  {privateInfo.caseManager?.length
                    ? (users.find((u) => u.id === privateInfo.caseManager![0])?.name ??
                      privateInfo.caseManager![0])
                    : 'Seleccionar responsable'}
                </span>
                <span className="text-xs text-ink/50 ml-2">{usersOpen ? '▲' : '▼'}</span>
              </button>
              {usersOpen && (
                <div className="absolute z-10 w-full mt-1 border-2 border-green-dark bg-paper-light rounded-2xl shadow-sticker-lg max-h-48 overflow-y-auto">
                  {users
                    .filter((u) => u.role !== 'user')
                    .map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => {
                          setPrivateInfo((prev) => ({ ...prev, caseManager: [user.id] }));
                          setShowOtherCaseManager(false);
                          setUsersOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 transition-colors border-2 ${
                          privateInfo.caseManager?.includes(user.id)
                            ? 'bg-green-forest/15 border-green-forest/30'
                            : 'border-transparent hover:bg-green-forest/10'
                        }`}
                      >
                        <span className="block text-sm font-medium text-ink">{user.name}</span>
                        <span className="block text-xs text-ink/60">{user.id}</span>
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={() => {
                      setPrivateInfo((prev) => ({ ...prev, caseManager: [] }));
                      setShowOtherCaseManager(true);
                      setUsersOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 transition-colors border-2 ${
                      showOtherCaseManager
                        ? 'bg-green-forest/15 border-green-forest/30'
                        : 'border-transparent hover:bg-green-forest/10'
                    }`}
                  >
                    <span className="block text-sm font-medium text-ink">Otro</span>
                    <span className="block text-xs text-ink/60">Escribir nombre manualmente</span>
                  </button>
                </div>
              )}
            </div>
          )}
          {showOtherCaseManager && (
            <>
              <input
                className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2 font-normal mt-1"
                type="text"
                placeholder="Nombre del responsable"
                value={privateInfo.caseManager?.[0] || ''}
                onChange={(e) =>
                  setPrivateInfo((prev) => ({
                    ...prev,
                    caseManager: e.target.value ? [e.target.value] : [],
                  }))
                }
                required
              />
              <p className="text-xs text-ink/80 mt-1 font-normal">
                Conviene seleccionar de la lista.
              </p>
            </>
          )}
        </label>
      )}

      <label className="flex flex-col font-bold gap-1">
        Nombre del contacto (transitorio/adoptante):
        {formErrors.contactName && (
          <div className="bg-signal text-paper-light text-sm rounded-2xl px-2">
            {FIELD_ERROR_MESSAGES.contactName}
          </div>
        )}
        <input
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2"
          type="text"
          name="contactName"
          value={privateInfo.contactName ?? ''}
          onChange={handlePrivateInfoChange}
        />
      </label>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-bold">Contactos:</h2>
        {formErrors.contacts && (
          <div className="bg-signal text-paper-light text-sm rounded-2xl px-2">
            {FIELD_ERROR_MESSAGES.contacts}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {contacts.map((contact, index) => (
            <div key={index} className="flex gap-2 items-center">
              <select
                className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2"
                value={contact.type}
                onChange={(e) => {
                  const newContacts = [...contacts];
                  newContacts[index].type = e.target.value as 'celular' | 'email' | 'other';
                  setContacts(newContacts);
                }}
              >
                <option value="celular">Celular</option>
                <option value="email">Email</option>
                <option value="other">Otro</option>
              </select>
              <input
                className="outline-2 bg-paper-light outline-ink/10 rounded-2xl p-2 flex-1"
                type="text"
                value={contact.value}
                onChange={(e) => {
                  const newContacts = [...contacts];
                  newContacts[index].value = e.target.value;
                  setContacts(newContacts);
                }}
                placeholder="Valor del contacto"
              />
              <button
                className="bg-signal text-paper-light px-3 py-2 rounded-2xl hover:bg-signal/90"
                onClick={(e) => {
                  e.preventDefault();
                  setContacts((prev) => prev.filter((_, i) => i !== index));
                }}
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>

        <button
          className="bg-green-forest text-paper-light px-4 py-2 rounded-2xl hover:bg-green-dark w-fit"
          onClick={(e) => {
            e.preventDefault();
            setContacts((prev) => [...prev, { type: 'celular', value: '' }]);
          }}
        >
          + Agregar contacto
        </button>
      </section>

      <label className="flex flex-col font-bold">
        <span>Fecha de inicio:</span>
        <p className="font-normal text-xs text-balance">
          (Esta es la fecha en la que se tomo el caso){' '}
        </p>
        <input
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2"
          type="date"
          name="since"
          defaultValue={formatMillisForInputDate(createTimestamp())}
          onChange={(e) =>
            setTransaction((prev) => ({
              ...prev,
              since: e.target.value ? new Date(e.target.value).getTime() : 0,
            }))
          }
        />
      </label>

      <label>
        <span className="font-bold">Vacunas del animal:</span>
        {privateInfo.vaccinations && privateInfo.vaccinations.length > 0 ? (
          <ul className="list-disc list-inside">
            {privateInfo.vaccinations.map((vaccine, index) => (
              <li
                key={index}
                className="flex gap-1 p-1 rounded-2xl justify-between items-center bg-sun/15"
              >
                <span>
                  {new Date(vaccine.date).toLocaleDateString('es-UY', { timeZone: 'UTC' })} -{' '}
                  {vaccine.vaccine}
                </span>
                <button
                  className="bg-signal text-paper-light px-2 rounded-2xl"
                  onClick={(e) => {
                    e.preventDefault();
                    const updatedVaccinations =
                      privateInfo.vaccinations?.filter((_, i) => i !== index) || [];
                    setPrivateInfo((prev) => ({
                      ...prev,
                      vaccinations: updatedVaccinations,
                    }));
                  }}
                >
                  Eliminar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink/60">No se han registrado vacunas.</p>
        )}
      </label>

      <label>
        <span className="font-bold">Agregar Vacuna:</span>
        <div className="flex flex-col gap-2">
          <input
            className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2 w-full"
            type="text"
            name="vaccineName"
            placeholder="Ej: Antirrabica"
            id="vaccineName"
          />
          <div className="flex gap-2 sm:flex-row flex-col">
            <input
              className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2"
              type="date"
              name="vaccineDate"
              id="vaccineDate"
              defaultValue={formatMillisForInputDate(createTimestamp())}
            />
            <button
              className="bg-green-forest w-full text-paper-light px-4 py-2 rounded-2xl"
              onClick={(e) => {
                e.preventDefault();
                const vaccineInput = document.getElementById('vaccineName') as HTMLInputElement;
                const dateInput = document.getElementById('vaccineDate') as HTMLInputElement;
                if (vaccineInput?.value && dateInput?.value) {
                  const newVaccine = {
                    vaccine: vaccineInput.value,
                    date: new Date(dateInput.value).getTime(),
                  };
                  setPrivateInfo((prev) => ({
                    ...prev,
                    vaccinations: prev.vaccinations
                      ? [...prev.vaccinations, newVaccine]
                      : [newVaccine],
                  }));
                  vaccineInput.value = '';
                  dateInput.value = '';
                }
              }}
            >
              Agregar registro
            </button>
          </div>
        </div>
      </label>

      <label className="flex flex-col font-bold">
        <span className="font-bold">Patologias del animal:</span>
        <textarea
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2 field-sizing-content"
          name="medicalConditions"
          onChange={handlePrivateInfoChange}
          placeholder='Ejemplo: "Diabetes, Epilepsia, si toma medicacion etc"'
          value={privateInfo.medicalConditions || ''}
        />
      </label>

      <label className="flex flex-col font-bold">
        <span>Información adicional:</span>
        <textarea
          className="outline-2  bg-paper-light outline-ink/10 rounded-2xl p-2 field-sizing-content"
          name="notes"
          onChange={handlePrivateInfoChange}
          placeholder='Ejemplo: "tiene coordinada una visita al veterinario el 15/08"'
          value={privateInfo.notes || ''}
        />
      </label>
    </section>
  );
}
