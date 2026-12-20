'use client';

import { useState } from 'react';

type Client = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  visited: boolean;
};

const SAMPLE: Client[] = [
  { id: '1', name: 'Client A', lat: 33.5731, lng: -7.5898, visited: false },
  { id: '2', name: 'Client B', lat: 33.58, lng: -7.6, visited: true },
];

export default function MapTourPage() {
  const [clients, setClients] = useState<Client[]>(SAMPLE);

  const toggle = (id: string) =>
    setClients((prev) =>
      prev.map((c) => (c.id === id ? { ...c, visited: !c.visited } : c)),
    );

  return (
    <div className="flex flex-1 min-h-[560px] h-full flex-col bg-white">
      <header className="p-4 text-lg font-bold">Suivi du parcours du jour</header>
      <div className="flex flex-1 gap-4 p-4">
        <iframe
          title="map"
          src="https://www.openstreetmap.org/export/embed.html?bbox=-7.7,33.5,-7.5,33.65&layer=mapnik"
          className="flex-1 rounded border"
        />
        <ul className="w-64 space-y-2">
          {clients.map((c) => (
            <li
              key={c.id}
              onClick={() => toggle(c.id)}
              className={`cursor-pointer rounded p-2 text-white ${
                c.visited ? 'bg-green-600' : 'bg-red-600'
              }`}
            >
              {c.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
