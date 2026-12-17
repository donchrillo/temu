# Temu-Aufträge in JTL-Wawi holen

Dieses Tool holt Bestellungen über die Temu-API ab und legt sie als Aufträge in JTL-Wawi an. Auf dem Rückweg meldet es Sendungsnummern und Bestände aus JTL an Temu.

> **Stand: Dezember 2026.** Das Tool lief bei uns im eigenen Betrieb. Wir nutzen es nicht mehr und entwickeln es nicht weiter. Der Code steht hier für alle, die ihn als Grundlage verwenden möchten. Support gibt es nicht.

## Was es macht

**Aufträge (`sync_orders`)**

1. Bestellungen mit Adressen und Preisen von Temu abrufen
2. In einer eigenen Datenbank speichern
3. Pro Bestellung ein XML erzeugen und in die JTL-Tabelle `tXMLBestellImport` schreiben, aus der JTL den Auftrag importiert
4. Sendungsnummern aus den JTL-Lieferscheinen lesen
5. Sendungsnummern an Temu melden

**Bestand (`sync_inventory`)**

1. Artikelliste von Temu laden (nur im Modus `full`)
2. Bestände aus JTL lesen
3. Mit dem letzten gemeldeten Stand vergleichen
4. Geänderte Bestände an Temu senden

Beide Jobs laufen nach Zeitplan oder auf Knopfdruck. Eine kleine Weboberfläche zeigt Status und Protokoll.

## Voraussetzungen

- JTL-Wawi mit Zugriff auf den Microsoft SQL Server (Datenbank `eazybusiness`)
- Zugangsdaten für die Temu Open API: App Key, App Secret und Access Token
- Python 3.11 oder 3.12, Node.js ab 20.19
- Unter Linux der „ODBC Driver 18 for SQL Server“
- Gleiche Artikelnummern: Die SKU bei Temu muss der Artikelnummer in JTL entsprechen

Das Tool greift direkt auf die JTL-Datenbank zu, nicht über eine offizielle JTL-Schnittstelle. Nach einem JTL-Update können sich Tabellen ändern. **Teste zuerst mit einer Kopie deiner JTL-Datenbank und lege vorher eine Sicherung an.**

## Einrichten

### 1. Code und Pakete

```bash
git clone https://github.com/donchrillo/temu.git
cd temu
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
mkdir -p data/temu/api_responses logs
```

### 2. Datenbank

`db_schema.sql` auf dem SQL Server ausführen, zum Beispiel im SQL Server Management Studio. Das Skript legt die Datenbank `toci` mit den Temu-Tabellen an. Ein anderer Name ist möglich, dann im Skript und bei `DB_TOCI` in `modules/shared/config/settings.py` ändern.

Der SQL-Benutzer braucht:

- Lese- und Schreibrechte in dieser Datenbank, dazu das Recht, die Protokolltabelle `scheduler_logs` anzulegen
- in `eazybusiness` Leserechte und Schreibrecht auf `dbo.tXMLBestellImport`

### 3. Zugangsdaten

Die Datei `modules/shared/config/.env` anlegen (sie ist von Git ausgeschlossen):

```ini
SQL_SERVER=192.0.2.10,1433
SQL_USERNAME=...
SQL_PASSWORD=...

TEMU_APP_KEY=...
TEMU_APP_SECRET=...
TEMU_ACCESS_TOKEN=...
# Standard ist der EU-Endpunkt:
# TEMU_API_ENDPOINT=https://openapi-b-eu.temu.com/openapi/router

# JTL-Firma und -Benutzer, Standard jeweils 1
JTL_K_FIRMA=1
JTL_K_BENUTZER=1
```

### 4. An deinen Betrieb anpassen

Einige Werte stehen fest im Code:

| Was | Wo | Voreinstellung |
|---|---|---|
| Lager für den Bestand | `jtl_repository.py`, `kWarenlager = 2` (zwei Stellen) | Lager 2 |
| Plattform beim JTL-Import | `jtl_repository.py`, `nPlattform` | 5 |
| Versandart und Zahlungsart | `xml_export_service.py` | `TEMU` |
| Steuersatz auf Versandkosten | `xml_export_service.py`, `VERSAND_MWST_SATZ` | 19 % |
| Versanddienstleister | `modules/temu/services/config.py`, `CARRIER_MAPPING` | DHL, DPD, UPS; die ID für Hermes ist nur ein Platzhalter |
| Länder | `modules/temu/services/config.py`, `LAND_ISO_MAP` | 18 Länder; **unbekannte Länder werden zu `DE`** |
| Portal-Skript unseres Servers | `frontend-react/index.html`, Zeile mit `station-guard.js` | bitte löschen |

`jtl_repository.py` liegt unter `modules/shared/database/repositories/jtl_common/`, `xml_export_service.py` unter `modules/jtl/xml_export/`.

### 5. Jobs vor dem ersten Start abschalten

Eingeschaltete Jobs laufen **sofort beim Start** los und schreiben in JTL und zu Temu. Setze deshalb in `workers/config/workers_config.json` zuerst beide Jobs auf `"enabled": false`.

### 6. Oberfläche bauen und starten

```bash
cd frontend-react && npm ci && npm run build && cd ..
.venv/bin/uvicorn main:app --host 127.0.0.1 --port 8401
```

Die Oberfläche läuft dann unter <http://127.0.0.1:8401/temu>, die API-Dokumentation unter <http://127.0.0.1:8401/api/docs>.

**Das Tool hat keine Anmeldung.** Wer die Adresse erreicht, kann Jobs starten. Nicht offen ins Netz stellen, sondern zum Beispiel hinter einen Reverse Proxy mit Login.

## Erster Lauf

1. `sync_orders` von Hand starten, mit Status 2 (nicht versendet) und wenigen Tagen.
2. Das Protokoll und die erzeugten XML-Dateien in `data/temu/export/` prüfen.
3. In JTL kontrollieren, ob Adresse, Artikel, Preise und Steuer stimmen.
4. Für den Bestand `sync_inventory` einmal im Modus `full` starten, damit die Artikelliste geladen wird. Achtung: Dieser Lauf sendet auch gleich Bestände an Temu.
5. Wenn alles passt, die Jobs in der Oberfläche einschalten.

## Bekannte Grenzen

- **Höchstens 100 Bestellungen pro Lauf.** Weitere Seiten der Temu-API werden nicht abgerufen.
- **Nur Status 2 für den Import verwenden.** Auch stornierte oder schon versendete Bestellungen, die das Tool noch nicht kennt, würden sonst als neue Aufträge an JTL gehen.
- **Fehlgeschlagene JTL-Importe werden nicht wiederholt.** Die Bestellung gilt trotzdem als exportiert. Im Protokoll nach „JTL insert_xml_import“ suchen.
- **Unbekannte Artikel bekommen Bestand 0.** Fehlt eine Temu-SKU in JTL oder schlägt die Bestandsabfrage fehl, kann das Tool 0 an Temu melden.
- **Stornos** werden nicht an JTL weitergegeben.
- Es gibt keine automatischen Tests.

Im Ordner `data/` liegen Namen und Adressen von Kunden im Klartext. Das Tool löscht diese Dateien nicht selbst.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `main.py` | Startpunkt, FastAPI-Server |
| `modules/temu/` | Abläufe für Aufträge, Bestand und Sendungsnummern |
| `modules/jtl/xml_export/` | Erzeugt das XML für JTL |
| `modules/shared/connectors/temu/` | Temu-API samt Signatur |
| `modules/shared/database/` | Datenbankzugriff |
| `workers/` | Zeitplan der Jobs |
| `frontend-react/` | Weboberfläche (React, TypeScript) |

Die Dateien in `docs/`, `deploy/` und `.opencode/` stammen aus unserem internen Betrieb und sind teils veraltet. Im Zweifel gilt der Code.

---

Lizenz: [MIT](LICENSE). Kein offizielles Produkt von Temu oder JTL-Software. Nutzung auf eigene Gefahr.
