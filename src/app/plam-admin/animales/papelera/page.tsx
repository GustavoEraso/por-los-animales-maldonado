'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Loader from '@/components/Loader';
import { Animal, AnimalTransactionType } from '@/types';
import { compareId } from '@/lib/compareId';
import FloatButton from '@/elements/FloatButton';
import { postFirestoreData } from '@/lib/firebase/postFirestoreData';
import { postTransactionData } from '@/lib/firebase/dashboardAnalytics';
import { getFirestoreData } from '@/lib/firebase/getFirestoreData';
import { auth } from '@/firebase';
import { Modal } from '@/components/Modal';
import { deleteFirestoreData } from '@/lib/firebase/deleteFirestoreData';
import { deleteImage } from '@/lib/deleteIgame';
import { handlePromiseToast } from '@/lib/handleToast';
import { TrashIcon, EyeIcon, ArrowLeftIcon } from '@/components/Icons';
import ProtectedRoute from '@/components/ProtectedRoute';
import { revalidateAnimalCache } from '@/lib/revalidateCache';
import { logger } from '@/lib/logger';

export default function AnimalsPage() {
  const router = useRouter();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [loading, setLoading] = useState<boolean>(true);
  const MIN_LOADING_TIME = 600;

  const [animalsToShow, setAnimalsToShow] = useState<Animal[]>([]);

  const [sortReference, setSortReference] = useState<string | boolean>('name');
  const [sortOrder, setSortOrder] = useState('>');
  const [sortedAnimals, setSortedAnimals] = useState<Animal[]>([]);
  const [refresh, setRefresh] = useState<boolean>(false);

  useEffect(() => {
    const start = Date.now();

    const fetchData = async () => {
      await getFirestoreData({ currentCollection: 'animals', onlyDeleted: true })
        .then((data) => {
          setAnimalsToShow(data as Animal[]);
        })
        .catch((error) => {
          logger({
            level: 'error',
            code: 'FETCH_ANIMALS',
            message: 'Error fetching Animals:',
            data: error,
          });
        });
    };
    fetchData().finally(() => {
      const elapsed = Date.now() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => {
          setLoading(false);
        }, remaining);
      } else {
        setLoading(false);
      }
    });
  }, [refresh]);

  useEffect(() => {
    if (!animalsToShow) {
      return;
    }
    const ref = sortReference as keyof Animal;
    const order = sortOrder;
    let response;
    if (animalsToShow.length < 1) {
      return;
    }
    if (typeof animalsToShow[0][ref] === 'boolean') {
      response = animalsToShow.slice().sort((a, b) => {
        if (order == '<') {
          return a[ref] === b[ref] ? 0 : a[ref] ? 1 : -1;
        } else {
          return a[ref] === b[ref] ? 0 : a[ref] ? -1 : 1;
        }
      });
    } else if (typeof animalsToShow[0][ref] === 'number') {
      response = animalsToShow.slice().sort((a, b) => {
        if (order == '<') {
          return Number(a[ref]) - Number(b[ref]);
        } else {
          return Number(b[ref]) - Number(a[ref]);
        }
      });
    } else if (typeof animalsToShow[0][ref] === 'string') {
      response = animalsToShow.slice().sort((a, b) => {
        const aVal = a[ref] as string;
        const bVal = b[ref] as string;

        if (ref === 'id') {
          const cmp = compareId(aVal, bVal);
          return order === '<' ? cmp : -cmp;
        }
        return order === '<' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      });
    } else {
      return;
    }

    setSortedAnimals(response);
  }, [animalsToShow, sortOrder, sortReference]);

  const sortAnimalBy = ({ reference }: { reference: string | boolean }) => {
    if (sortReference === reference) {
      setSortOrder(() => (sortOrder == '>' ? '<' : '>'));
      return;
    }
    setSortReference(reference);
  };
  const renderDirection = (ref: string) =>
    sortReference === ref ? (sortOrder === '>' ? '▼' : '▲') : '';

  const handleRestore = async (currentId: string) => {
    const start = Date.now();
    setLoading(true);
    try {
      const animal = sortedAnimals.find((animal) => animal.id === currentId);
      if (!animal) throw new Error(`Animal with id ${currentId} not found`);

      const updatedAnimal = { ...animal, isDeleted: false, isVisible: false, isAvailable: false };
      const newTransactionData: AnimalTransactionType = {
        date: Date.now(),
        modifiedBy: auth.currentUser?.email || '',
        transactionType: 'update',
        isDeleted: false,
        isVisible: false,
        isAvailable: false,
        id: currentId,
        name: animal.name,
        since: Date.now(),
      };

      const promises = Promise.all([
        postFirestoreData<Animal>({
          data: updatedAnimal,
          currentCollection: 'animals',
          id: currentId,
        }),
        postTransactionData({
          data: newTransactionData,
        }),
      ]);

      await handlePromiseToast(promises, {
        messages: {
          pending: {
            title: 'Restaurando animal...',
            text: `'Por favor, espera mientras restauramos a ${animal.name}.'`,
          },
          success: { title: 'Éxito', text: `${animal.name} ha sido restaurado correctamente.` },
          error: { title: 'Error', text: `Hubo un error al restaurar a ${animal.name}.` },
        },
      });

      // Invalidate animals cache
      await revalidateAnimalCache(currentId);

      setRefresh(!refresh);
    } catch (error) {
      const elapsed = Date.now() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => {
          setLoading(false);
        }, remaining);
      } else {
        setLoading(false);
      }

      logger({
        level: 'error',
        code: 'RESTORE_ANIMAL',
        message: 'Error restoring animal:',
        data: error,
      });
    } finally {
      const elapsed = Date.now() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => {
          setLoading(false);
        }, remaining);
      } else {
        setLoading(false);
      }
    }
  };

  const handleHardDeleteSingleAnimal = async ({ animal }: { animal: Animal }) => {
    const start = Date.now();
    setLoading(true);
    try {
      const images = animal.images;
      for (const image of images) {
        if (image.imgId) {
          await handlePromiseToast(deleteImage(image.imgId), {
            messages: {
              pending: {
                title: 'Eliminando imagen...',
                text: `'Por favor, espera mientras eliminamos la imagen de ${animal.name}.'`,
              },
              success: {
                title: 'Éxito',
                text: `La imagen de ${animal.name} ha sido eliminada correctamente.`,
              },
              error: {
                title: 'Error',
                text: `Hubo un error al eliminar la imagen de ${animal.name}.`,
              },
            },
          });
        }
      }

      const newTransaction: AnimalTransactionType = {
        id: animal.id,
        name: animal.name,
        transactionType: 'delete',
        hardDeleted: true,
        date: Date.now(),
        since: Date.now(),
        modifiedBy: auth.currentUser?.email || '',
      };

      const promises = Promise.all([
        deleteFirestoreData({ collection: 'animals', docId: animal.id }),
        postTransactionData({
          data: newTransaction,
        }),
      ]);
      await handlePromiseToast(promises, {
        messages: {
          pending: {
            title: 'Eliminando animal...',
            text: `'Por favor, espera mientras eliminamos a ${animal.name}.'`,
          },
          success: { title: 'Éxito', text: `${animal.name} ha sido eliminado correctamente.` },
          error: { title: 'Error', text: `Hubo un error al eliminar a ${animal.name}.` },
        },
      });

      // Invalidate animals cache
      await revalidateAnimalCache(animal.id);
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_ANIMAL',
        message: 'Error to delete animal:',
        data: error,
      });
    } finally {
      const elapsed = Date.now() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => {
          setLoading(false);
        }, remaining);
      } else {
        setLoading(false);
      }
      setRefresh(!refresh);
    }
  };

  const handleAllHardDelete = () => {
    const start = Date.now();
    setLoading(true);
    try {
      for (const animal of animalsToShow) {
        handleHardDeleteSingleAnimal({ animal });
      }
    } catch (error) {
      logger({
        level: 'error',
        code: 'DELETE_ANIMALS',
        message: 'Error to delete animals:',
        data: error,
      });
    } finally {
      const elapsed = Date.now() - start;
      const remaining = MIN_LOADING_TIME - elapsed;
      if (remaining > 0) {
        setTimeout(() => {
          setLoading(false);
        }, remaining);
      } else {
        setLoading(false);
      }
      setRefresh(!refresh);
    }
  };

  return (
    <ProtectedRoute requiredRole="rescatista" redirectPath="plam-admin">
      <section className=" flex flex-col gap-2  items-center pb-28">
        {loading && <Loader />}
        <div className="flex items-center gap-2">
          <TrashIcon size="md" className="text-signal" title="Papelera" />
          <h3 className="text-2xl font-bold underline">Papelera</h3>
        </div>
        <div className="relative overflow-x-auto shadow-sticker rounded-2xl ">
          <table className="w-full text-sm text-left rtl:text-right text-ink/60">
            <thead className="text-xs text-ink/80 uppercase bg-paper">
              <tr>
                <th className="w-fit" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'id' })}
                  >{`ID ${renderDirection('id')}`}</button>
                </th>
                <th className="w-fit" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start  hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'name' })}
                  >{`NOMBRE ${renderDirection('name')}`}</button>
                </th>
                <th className="w-fit hidden sm:table-cell" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start  hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'gender' })}
                  >{`GENERO ${renderDirection('gender')}`}</button>
                </th>
                <th className="w-fit hidden md:table-cell" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start  hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'species' })}
                  >{`ESPECIE ${renderDirection('species')}`}</button>
                </th>
                <th className="w-fit hidden md:table-cell" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start  hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'lifeStage' })}
                  >{`EDAD ${renderDirection('lifeStage')}`}</button>
                </th>
                <th className="w-fit" scope="col">
                  <button
                    className=" py-3 px-2 md:px-4 lg:px-6 w-full text-start  hover:bg-ink/15"
                    onClick={() => sortAnimalBy({ reference: 'status' })}
                  >{`SITUACIÓN ${renderDirection('status')}`}</button>
                </th>
                <th scope="col" className=" py-3">
                  <span className="sr-only">Ver Detalles</span>
                </th>
                <th scope="col" className=" py-3">
                  <span className="sr-only">Editar</span>
                </th>
                <th scope="col hidden sm:table-cell" className=" py-3">
                  <span className="sr-only">Elimiar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {animalsToShow.length > 0 &&
                sortedAnimals?.map((animal) => (
                  <tr key={animal.id} className="bg-paper-light border-b-2 hover:bg-paper">
                    <th
                      scope="row"
                      className="px-2 py-4 outline-1 outline-ink/10 font-medium text-ink whitespace-nowrap text-center"
                    >
                      {animal.id}
                    </th>
                    <td className="px-2 py-4 outline-1 outline-ink/10">{animal.name}</td>
                    <td className="px-2 py-4 outline-1 outline-ink/10 hidden sm:table-cell">
                      {animal.gender}
                    </td>
                    <td className="px-2 py-4 outline-1 outline-ink/10 hidden md:table-cell ">
                      {animal.species}
                    </td>
                    <td className="px-2 py-4 outline-1 outline-ink/10 hidden md:table-cell">
                      {animal.lifeStage}
                    </td>
                    <td className="px-2 py-4 outline-1 outline-ink/10 text-nowrap">
                      {animal.status}
                    </td>

                    <td className="px-2 py-4 text-right">
                      <Link
                        href={`/plam-admin/animales/${animal.id}`}
                        prefetch={false}
                        className="font-medium text-green-forest hover:underline flex items-center justify-end gap-1"
                      >
                        <EyeIcon size={16} title="Ver detalles" />
                        <span className="hidden sm:inline">Ver Detalles</span>
                      </Link>
                    </td>

                    <td className="px-2 py-4 text-right hidden sm:table-cell">
                      <Modal
                        buttonStyles="font-medium text-green-forest hover:underline cursor-pointer flex items-center justify-end gap-1"
                        buttonText={
                          <>
                            <ArrowLeftIcon size={16} title="Restaurar animal" />
                            <span className="hidden md:inline">Restaurar</span>
                          </>
                        }
                      >
                        <section className="flex flex-col items-center justify-around bg-paper-light w-full min-h-full p-4 gap-1 text-center text-ink ">
                          <h2 className="text-2xl font-bold">
                            ¿Estás seguro de que quieres restaurar?
                          </h2>
                          <article className="grid grid-rows-[1fr_auto] rounded-sticker overflow-hidden shadow-sticker-lg bg-paper w-3/5 h-auto">
                            <div className="aspect-square">
                              <Image
                                className="w-full h-full object-cover bg-paper-light"
                                src={animal.images?.[0]?.imgUrl ?? '/logo300.webp'}
                                alt={animal.images?.[0]?.imgAlt ?? animal.name}
                                width={300}
                                height={300}
                              />
                            </div>
                            <div className="flex flex-col items-center justify-between gap-1 p-2">
                              <span className="uppercase text-2xl text-center font-extrabold">
                                Nombre: {animal.name}
                              </span>
                              <span className="uppercase text-2xl text-center font-extrabold">
                                Id :{animal.id}
                              </span>
                              <button
                                onClick={() => handleRestore(animal.id)}
                                className="bg-green-forest text-paper-light text-xl px-4 py-2 rounded-2xl hover:bg-green-dark transition duration-300 flex items-center gap-2"
                              >
                                <ArrowLeftIcon size={20} title="Restaurar" color="white" />
                                Sí, Restaurar
                              </button>
                            </div>
                          </article>
                        </section>
                      </Modal>
                    </td>
                    <td className="px-2 py-4 text-right hidden sm:table-cell">
                      <Modal
                        buttonStyles="font-medium text-signal hover:underline cursor-pointer flex items-center justify-end gap-1"
                        buttonText={
                          <>
                            <TrashIcon size={16} title="Eliminar definitivamente" />
                            <span className="hidden md:inline">Eliminar</span>
                          </>
                        }
                      >
                        <section className="flex flex-col items-center justify-around bg-paper-light w-full min-h-full p-4 gap-1 text-center text-ink ">
                          <h2 className="text-2xl font-bold">
                            ¿Estás seguro de que quieres eliminar definitivamente este animal?
                          </h2>
                          <article className="grid grid-rows-[1fr_auto] rounded-sticker overflow-hidden shadow-sticker-lg bg-paper w-3/5 h-auto">
                            <div className="aspect-square">
                              <Image
                                className="w-full h-full object-cover bg-paper-light"
                                src={animal.images?.[0]?.imgUrl ?? '/logo300.webp'}
                                alt={animal.images?.[0]?.imgAlt ?? animal.name}
                                width={300}
                                height={300}
                              />
                            </div>
                            <div className="flex flex-col items-center justify-between gap-1 p-2">
                              <span className="uppercase text-2xl text-center font-extrabold">
                                Nombre: {animal.name}
                              </span>
                              <span className="uppercase text-2xl text-center font-extrabold">
                                Id :{animal.id}
                              </span>
                              <button
                                onClick={() => handleHardDeleteSingleAnimal({ animal })}
                                className="bg-signal text-paper-light text-xl px-4 py-2 rounded-2xl hover:bg-signal/80 transition duration-300 flex items-center gap-2"
                              >
                                <TrashIcon
                                  size={20}
                                  title="Eliminar definitivamente"
                                  color="white"
                                />
                                Eliminar definitivamente
                              </button>
                            </div>
                          </article>
                        </section>
                      </Modal>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {animalsToShow.length < 1 && <p className="text-center">No hay animales que mostar</p>}
        </div>

        <Modal
          buttonText={
            <>
              <TrashIcon size={20} title="Vaciar papelera" />
              <span>Vaciar Papelera</span>
            </>
          }
          buttonStyles="font-medium text-signal hover:underline cursor-pointer flex items-center gap-2"
        >
          <section className="flex flex-col items-center justify-around bg-paper-light w-full min-h-full p-4 gap-1 text-center text-ink ">
            <h2 className="text-2xl font-bold">¿Estás seguro de que quieres vaciar la apelera?</h2>

            <p className="text-2xl font-bold">Se eliminaran los siguientes id</p>
            <ul className="list-disc">
              {animalsToShow.map((animal) => (
                <li className="text-xl font-bold" key={`bydelete${animal.id}`}>
                  {animal.id}
                </li>
              ))}
            </ul>
            <button
              onClick={handleAllHardDelete}
              className="bg-signal text-paper-light text-xl px-4 py-2 rounded-2xl hover:bg-signal/80 transition duration-300 flex items-center gap-2"
            >
              <TrashIcon size={20} title="Eliminar todo" color="white" />
              Eliminar definitivamente
            </button>
          </section>
        </Modal>

        <FloatButton
          buttonStyle="add"
          action={() => {
            router.push('/plam-admin/animales/crear');
          }}
        />
      </section>
    </ProtectedRoute>
  );
}
