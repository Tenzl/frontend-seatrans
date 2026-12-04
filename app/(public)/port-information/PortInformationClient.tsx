'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowRight, ChevronDown, Search, Ship, X } from 'lucide-react'

import { Input } from '@/shared/components/ui/input'
import { getPortById, PORTS, type PortInfo } from './portData'
import styles from './PortInformation.module.css'

interface PortInformationClientProps {
  portId?: string
}

function portName(port: PortInfo) {
  return port.name.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}

function searchableName(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[\s-]+/g, ' ')
    .trim()
}

function PortDirectory({ selectedPort }: { selectedPort: PortInfo }) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const keyword = searchableName(query)
  const filteredPorts = PORTS.filter((port) => searchableName(port.name).includes(keyword))

  return (
    <aside className={styles.directory} aria-label="Port directory">
      <h2 className={styles.directoryTitle}>Port directory</h2>
      <button
        className={styles.directoryToggle}
        type="button"
        aria-expanded={expanded}
        aria-controls="port-directory-controls"
        onClick={() => setExpanded((current) => !current)}
      >
        <Search aria-hidden="true" />
        <span>Find a port</span>
        <ChevronDown aria-hidden="true" />
      </button>

      <div id="port-directory-controls" className={styles.directoryContent} data-expanded={expanded}>
        <div className={styles.search}>
          <Search aria-hidden="true" className={styles.searchIcon} />
          <Input
            ref={inputRef}
            type="search"
            aria-label="Search by port name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ports"
          />
          {query && (
            <button
              className={styles.clearSearch}
              type="button"
              aria-label="Clear port search"
              onClick={() => {
                setQuery('')
                inputRef.current?.focus()
              }}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </div>

        {filteredPorts.length ? (
          <nav aria-label="Ports">
            <ul className={styles.portList}>
              {filteredPorts.map((port) => (
                <li key={port.id}>
                  <Link
                    href={`/port-information/${port.id}`}
                    aria-current={selectedPort.id === port.id ? 'true' : undefined}
                    className={styles.portLink}
                    onClick={() => setExpanded(false)}
                  >
                    <span>
                      <strong>{portName(port)}</strong>
                      <small>{port.status === 'updating' ? 'Updating' : 'Published'}</small>
                    </span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <p className={styles.noResults} role="status">No matching ports. Try another name.</p>
        )}
      </div>
    </aside>
  )
}

function PortSheet({ port }: { port: PortInfo }) {
  const updating = port.status === 'updating'
  const publishedPort = PORTS.find((item) => item.status === 'ready')
  const facts = [
    ['Port location', port.location],
    ['Pilot boarding position', port.pilotBoardingPosition],
    ['Port access channel', port.accessChannel],
    ['Tide regime', port.tideRegime],
  ]

  return (
    <article className={styles.sheet} aria-labelledby="selected-port-heading">
      <header className={styles.sheetHeader}>
        <h2 id="selected-port-heading">{portName(port)}</h2>
        <span className={styles.status}>{updating ? 'Updating' : 'Published'}</span>
      </header>

      {updating ? (
        <div className={styles.pending}>
          <h3>Port information is being updated</h3>
          <p>Navigation notes, berth information and restrictions will appear when published.</p>
          {publishedPort && (
            <Link href={`/port-information/${publishedPort.id}`} className={styles.textLink}>
              View {portName(publishedPort)} <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
      ) : (
        <div className={styles.sheetBody}>
          <section aria-labelledby="navigation-heading">
            <h3 id="navigation-heading">Navigation and tides</h3>
            <dl className={styles.facts}>
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.detailSection} aria-labelledby="berths-heading">
            <h3 id="berths-heading">Main berths</h3>
            <ul className={styles.berthList}>
              {port.mainBerths.map((berth) => (
                <li key={berth}><Ship aria-hidden="true" /> <span>{berth}</span></li>
              ))}
            </ul>
          </section>

          <section className={styles.detailSection} aria-labelledby="restrictions-heading">
            <h3 id="restrictions-heading">Port restrictions</h3>
            <ul className={styles.restrictions}>
              {port.restrictions.map((restriction) => (
                <li key={restriction}>
                  {restriction.split(/(restricted)/gi).map((part, index) =>
                    part.toLowerCase() === 'restricted'
                      ? <span key={index} className="blur-sm select-none">{part}</span>
                      : part
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </article>
  )
}

export default function PortInformationClient({ portId }: PortInformationClientProps) {
  const selectedPort = getPortById(portId)

  return (
    <main className={styles.page}>
      <header className={styles.masthead}>
        <div className={`${styles.container} ${styles.mastheadContent}`}>
          <div>
            <h1>Port information</h1>
            <p>Nautical notes, berth details and operating limits for ports in Vietnam.</p>
          </div>

          <div className={styles.mastheadImage}>
            <Image
              src="/services/maritime-inquiry.webp"
              alt=""
              fill
              sizes="(max-width: 767px) 1px, (max-width: 1023px) 340px, 420px"
            />
          </div>
        </div>
      </header>

      <div className={`${styles.container} ${styles.workspace}`}>
        <PortDirectory key={selectedPort.id} selectedPort={selectedPort} />
        <PortSheet port={selectedPort} />
      </div>
    </main>
  )
}
