// ==UserScript==
// @name         HASA – Horizon Ascension Assistant
// @namespace    horiversum.hasa
// @version      1.4.0-alpha.22
// @charset      UTF-8
// @updateURL    https://raw.githubusercontent.com/KurtV731/hasa/dev-1.4-alpha1/01%20Entwicklung/Userscript/Aktuell/HASA-AKTUELL.user.js
// @downloadURL  https://raw.githubusercontent.com/KurtV731/hasa/dev-1.4-alpha1/01%20Entwicklung/Userscript/Aktuell/HASA-AKTUELL.user.js
// @description  Horizon-Assistent mit kompakter Galaxiescanner-Anzeige und aktiver lokaler IndexedDB
// @match        https://horiversum.org/game/main/main.php*
// @match        https://horiversum.org/game/stat/index.php*
// @match        https://horiversum.org/game/stat/stat_main.php*
// @grant        GM_info
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      techtree.kommandobasis.eu
// @connect      hasa.li
// @noframes
// ==/UserScript==

/*
 HASA – Inhaltsverzeichnis (Strg+F nach der Abschnittskennung suchen)
 [HASA-01]  Zentrale Konfiguration und Serveradressen
 [HASA-02]  Startschutz, Version, Spielrunde und Dienstezustand
 [HASA-03]  Serverkommunikation und Anmeldung
 [HASA-04]  Ressourcenschonende Hintergrundaufgaben
 [HASA-05]  Ereignisregister, Nachrichten und Durchbrüche
 [HASA-06]  Händlerangebote: Bewertung und farbliche Markierung
 [HASA-07]  Ereignisscanner und Registeranzeige
 [HASA-08]  ASFI-Sichtungen und Historie
 [HASA-09]  Ereignisübertragung und Produktionsspeicher
 [HASA-10]  Offene Entscheidungen, Atomabfall
 [HASA-11]  Händlerablauf und letzte Stunde
 [HASA-12]  Gebäudeüberwachung, Abriss und Meteoritenschäden
 [HASA-13]  Motivationsvideos, Nachrichtenschutz und gespeicherte Berichte
 [HASA-14]  Ressourcenproduktion und laufende Ereignisse
 [HASA-15]  Prospektionsberichte (PRDR)
 [HASA-16]  Erkundungsziele (EXDR)
 [HASA-17]  Galaxiescanner, Markierungen und Serverübertragung
 [HASA-18]  HASA-Anmeldung, Galaxiedatenbank und Listen
 [HASA-19]  Oberflächen-, Speicher- und Planungsgrundlagen
 [HASA-20]  Hilfsfunktionen und Ascension-Daten
 [HASA-21]  Lokale Datenbank, GM-Speicher und Migration
 [HASA-22]  Fensterposition, Größenänderung und Grundbox
 [HASA-23]  Ascension-Analyse und Horizon-Direktnavigation
 [HASA-24]  TechTree / STAN, Spielstand und Voraussetzungen
 [HASA-25]  Forschungsplanung und Zielwege
 [HASA-26]  Flottenkapazität und Flottenstatistik
 [HASA-27]  Planungsanzeige, Hauptbox und UI-Bedienung
 [HASA-28]  Laufzeitstatus und Bauüberwachung
 [HASA-29]  Alarmanzeige, akustische Alarme und Auslösung
 [HASA-30]  Spielbereich, Planet, Gebäudestatus und Markierungen
 [HASA-31]  Forschungsüberwachung und Seitenscan
 [HASA-32]  Adressbuch: passive Auswertung von Spielinformationen
 [HASA-33]  Adressbuch: Übertragung und Warteschlange
 [HASA-34]  GalaxyMag: Archiv, Import und Leseansicht
 [HASA-35]  GalaxyMag: Adressbuch-Auswertung
 [HASA-36]  Sitzungssteuerung und Start des Userscripts
 Die Abschnitte gliedern die bestehende Reihenfolge; keine Funktionsblöcke wurden umsortiert.
*/

(function () {
    'use strict';

    // ===== [HASA-01] Zentrale Konfiguration und Serveradressen =====
    // Betreiberwechsel: Basisadressen nur hier ändern (ohne abschließenden /).
    // AUSNAHME: Tampermonkey wertet @match, @connect, @updateURL und
    // @downloadURL vor dem Start des JS aus. Bei einem Wechsel auch den
    // Installationskopf oben anpassen. @namespace ist die Script-Identität.
    const HASA_CONFIG = Object.freeze({
        WEBSITE: 'https://hasa.li',
        HORIZON: 'https://horiversum.org',
        TECHTREE: 'https://techtree.kommandobasis.eu',
        GITHUB_RAW: 'https://raw.githubusercontent.com',
        ARCHIV_REPOSITORY: 'KurtV731/hasa',
        ARCHIV_COMMIT: '649802d1780413731b2cdcb30ff61a2796e27663',
        API_PFAD: '/api/',
        SPIEL_PFAD: '/game/main/main.php',
        STATISTIK_PFAD: '/game/stat/',
        MAGAZIN_PFAD: '/homepage/newspaper/',
        ARCHIV_PFAD: '/download/galaxymag/',
        ARCHIV_REPOSITORY_PFAD: '/02%20Website/download/galaxymag/',
        RUNDE: 8
    });

    const HASA_RUNDE = HASA_CONFIG.RUNDE;
    const HASA_RUNDE_SCHLUESSEL = 'runde' + HASA_RUNDE;
    const HASA_WEB_ORIGIN = new URL(HASA_CONFIG.WEBSITE).origin;
    const HASA_API_BASE = HASA_CONFIG.WEBSITE + HASA_CONFIG.API_PFAD;
    const HASA_GALASCAN_API_URL = HASA_API_BASE + 'systems.php';
    const HASA_PRDR_API_URL = HASA_API_BASE + 'prospection-reports.php';
    const HASA_GALAXY_DB_URL = HASA_API_BASE + 'galaxy.php';
    const HASA_GALAXY_READ_URL = HASA_API_BASE + 'galaxy-read.php';
    const HASA_USER_ADMIN_URL = HASA_API_BASE + 'user-admin.php';
    const HASA_AUTH_STATUS_URL = HASA_API_BASE + 'auth-status.php';
    const HASA_LOGIN_BASE_URL = HASA_API_BASE + 'login.php';
    const HASA_LOGIN_URL = HASA_LOGIN_BASE_URL + '?next=' + encodeURIComponent('galaxy.php?round=' + HASA_RUNDE);
    const HASA_EVENT_API = HASA_API_BASE + 'event-record.php';
    const HASA_PRODUCTION_API = HASA_API_BASE + 'production-samples.php';
    const HASA_EVENT_LIST = HASA_API_BASE + 'events.php';
    const HASA_ADDRESS_API = HASA_API_BASE + 'address-book.php';

    const HASA_GAME_MAIN_URL = HASA_CONFIG.HORIZON + HASA_CONFIG.SPIEL_PFAD;
    const HASA_GAME_PATHS = [HASA_CONFIG.SPIEL_PFAD,
        HASA_CONFIG.STATISTIK_PFAD + 'index.php', HASA_CONFIG.STATISTIK_PFAD + 'stat_main.php'];
    const HASA_GAME_MESSAGES_URL = HASA_GAME_MAIN_URL + '?cmd=message';
    const HASA_GAME_ASCENSION_URL = HASA_GAME_MAIN_URL + '?cmd=account&send=changeTab&area=4';
    const HASA_GAME_BUILDING_URL = HASA_GAME_MAIN_URL + '?cmd=building';
    const HASA_GAME_RESEARCH_URL = HASA_GAME_MAIN_URL + '?cmd=research';
    const HASA_GAME_SHIPYARD_URL = HASA_GAME_MAIN_URL + '?cmd=shipyard';
    const HASA_GAME_FLEET_URL = HASA_GAME_MAIN_URL + '?cmd=fleet';
    const HASA_GAME_FLEET_PATH = HASA_CONFIG.SPIEL_PFAD + '?cmd=fleet';

    const HASA_TECHTREE_HOME_URL = HASA_CONFIG.TECHTREE + '/';
    const TECHTREE_BASIS_URL = HASA_TECHTREE_HOME_URL + 'objects/details/id/';
    const TECHTREE_LISTEN = ['building', 'research', 'ship', 'defense'].map(
        type => ({ type, url: HASA_TECHTREE_HOME_URL + 'objects/' + type }));

    const HASA_MAGAZIN_URL = HASA_CONFIG.HORIZON + HASA_CONFIG.MAGAZIN_PFAD;
    const HASA_MAGAZIN_ARCHIV = HASA_CONFIG.WEBSITE + HASA_CONFIG.ARCHIV_PFAD;
    // Unveränderlicher Archivstand als Rückfall, unabhängig vom Live-Server.
    const HASA_MAGAZIN_ARCHIV_KOPIE = HASA_CONFIG.GITHUB_RAW + '/' +
        HASA_CONFIG.ARCHIV_REPOSITORY + '/' + HASA_CONFIG.ARCHIV_COMMIT +
        HASA_CONFIG.ARCHIV_REPOSITORY_PFAD;
    // ===== Ende zentrale Konfiguration =====

/*
 Alpha39a (23.10.2026): Manuelle Vorabfassung zur Abnahme. Gebäudestufe 0,
 sichtbare Video-Restzeit, vollständige Scrollbereiche. Server: private
 Video-/Durchbruchlisten und Ressourcenverlauf. Keine automatische Aktualisierung.

 Alpha38 (22.10.2026): HASA-Dienste auf hasa.li/api, passende Cookiepartition;
 zehn Wiki-Besiedelungszeiten in den Kolonisationsschiff-Tooltips.

 Alpha37 (21.10.2026): Metallminen-Wassereinbruch und Reparatur gezielt auswerten.

 Alpha36 (19.10.2026): Verschieben und Größenänderung enden auch bei\n verlorener Maustastenfreigabe, Fokusverlust und Fensterneuaufbau.\n\n Alpha35 (18.10.2026): Anmeldereiter wiederverwenden, Status direkt prüfen;
 gezielte Cookie-Partition und Schutz gegen Start auf HASA-Webseiten.

 Alpha34 (18.10.2026): Produktionsrate und /h bleiben auch in Fettschrift zusammen.

 Alpha33 (18.10.2026): Bestätigtes Motivationsvideo eine Stunde ab
 Meldungszeit kräftig grün; danach andere Ereignisfarben wiederherstellen.

 Alpha32 (16.10.2026): Forschungsstand und Scrollposition abgesichert;
 Menüs bleiben geschlossen, Zwischenziele direkt im offenen Planer.
 Ressourcenfarben nur bei erkannten laufenden Ereignissen, ohne Rahmen.

 Alpha31 (15.10.2026): Kleine Speicherhaken direkt in der Nachrichtenliste;
 Werkzeugleiste außerhalb des Galaxiescanners oberhalb von Ascension.

 Alpha30 (13.10.2026): Übersicht direkt erfassen und in MariaDB sichern.
 Grünes Häkchen erst nach Serverbestätigung; zentrale ASFI-/Gildenlisten.
 Produktionsmessung alle 15 Minuten und Vergleichsrahmen im Spielekopf.

 Alpha29 (13.10.2026): Echte Berichtsräume und Absenderposition erfassen;
 lokale ASFI-Liste aus Planetzerbruch und sichtbaren Galaxiedaten.
 Technologischer Durchbruch/Gildenvorstand aufgenommen; Forschung unverändert.

 Alpha28 (12.10.2026): Lokales Ereignisregister mit Wiki-Katalog,
 Nachrichtenkennung, Originaltext, Übersicht und geöffneten Berichten.
 Keine automatische Fachauswertung; nur bei gültiger HASA-Anmeldung.

 Alpha27 (12.10.2026): STAN-Rückfallsicherung, neuester gültiger lokaler
 Bestand, keine rote Ablaufwarnung für nutzbare Daten. Bekannte Schiffs-
 und Verteidigungsziele vom 27.09.2026 als historische Basis enthalten.
==========================================================
 HASA – Horizon Ascension Assistant

 Version : 1.4.0 Alpha 11
 Status  : Anmeldestatus, Tages-Sitzung und vorhandene Spielassistenten
 Build   : 2026-10-19

 Neu in Alpha 26:
 - ältere bekannte Planungsobjekte bleiben im Zielkatalog auswählbar
 - Schiffe und Verteidigungen aus früheren STAN-Ständen wieder sichtbar
 - ältere Ziele ausdrücklich kennzeichnen; aktuelle XML unverändert behalten

 Neu in Alpha 25:
 - Versions- und Buildanzeige auf Alpha 25 berichtigt
 - Änderungshinweise ausschließlich am Anfang; kein Kommentaranhang am Ende
 - fehlende Voraussetzungen rekursiv mit Herkunft anzeigen
 - Forschungsstände global, Gebäudestände je erkanntem Planeten
 - eindeutige IDs statt Teiltreffer; normale Zielwahl mit nächster Stufe

 Neu in Alpha 24:
 - gültige STAN-Daten trotz angehängter PHP-Serverwarnungen importieren
 - ausschließlich erkannte Warnmeldungen hinter dem XML-Ende ignorieren
 - beschädigte XML-Inhalte und unbekannte Zusätze weiterhin zurückweisen

 Neu in Alpha 23:
 - Anfangsposition und gespeicherte Fensterposition bleiben im sichtbaren Browserbereich
 - unpassende Spielanker werden automatisch auf den sichtbaren Bereich begrenzt
 - Fenstergröße/Zoom werden ohne versteckte Bedienung automatisch berücksichtigt
 - die Bereitschaftsanzeige bleibt bei geringer Höhe scrollbar

 Neu in Alpha 22:
 - der links oben sichtbare Planet gilt verbindlich als aktueller Planet
 - Bauziele erhalten den Planetennamen auch ohne PlanetSelectBox-Auswahlliste
 - bereits gespeicherte Baualarme mit „Planet nicht erkannt“ werden nachträglich berichtigt

 Neu in Alpha 21:
 - Forschungsplanung bleibt auch ohne aktuellen STAN-Wochenstand benutzbar
 - HASA verwendet zuerst den letzten lokal gespeicherten STAN-Bestand
 - bei einer frischen Installation wird automatisch der öffentliche Community-TechTree geladen
 - ein später eingelesener aktueller STAN-Stand ersetzt den Rückfallbestand wie gewohnt
 - persönliche Forschungsstände bleiben weiterhin rundenspezifisch getrennt

 Neu in Alpha 20:
 - Tampermonkey erkennt die bestehende HASA-Anmeldung auf hasa.li
 - der angemeldete Spielername wird statt eines fest eingebauten Namens übertragen
 - Galaxiesysteme und Sondenberichte werden ausschließlich in Runde 8 geschrieben
 - der CSRF-Schutz der Anmeldung wird bei jeder Schreibanfrage mitgeführt
 - ohne Anmeldung bleiben neue Daten lokal beziehungsweise in der Warteschlange
 - ein Anmeldeknopf führt direkt zur HASA-Anmeldung; danach wird automatisch weitergesendet

 Neu in Alpha 19:
 - die von Hand eingestellte HASA-Breite bleibt beim Öffnen eines Bereichs erhalten
 - Inhalte dürfen das HASA-Fenster nicht mehr selbstständig verbreitern
 - normaler Text bricht in schmalen Ansichten um
 - wirklich breite Tabellen und Listen erhalten innerhalb von HASA einen Laufbalken
 - die Horizon-Spielfläche wird durch aufklappende HASA-Inhalte nicht weiter verdeckt

 Neu in Alpha 18:
 - Runde 8 verwendet einen vollständig neuen persönlichen Forschungs- und Gebäudestand
 - alte Galaxie- und Sondendaten aus Runde 7 bleiben getrennt erhalten
 - laufende Bau- und Forschungsalarme aus Runde 7 werden nicht übernommen
 - Galaxie- und Sondenübertragung bleibt aus, bis die Serverdatenbank Runden trennt
 - der Galaxiedatenbank-Knopf übernimmt die aktuell sichtbare beziehungsweise letzte Position

 Neu in Alpha 17:
 - sichtbare Galaxiesysteme werden bei aktivem HASA ohne Zusatzschalter erfasst
 - neue Sondenberichte werden ohne Zusatzschalter an MariaDB übertragen
 - der Galaxiescan prüft alle 35 Sekunden und sendet nur bei geändertem Inhalt
 - der Datenbankknopf steht oben neben den drei Statuspunkten

 Aus Alpha 16 übernommen:
 - Horizon zeigt beim laufenden Gebäudebau bereits die Zielstufe an
 - HASA zieht während des laufenden Bauauftrags eine Stufe ab
 - Gebäudevoraussetzungen gelten dadurch erst nach wirklicher Fertigstellung als erfüllt

 Aus Alpha 15 übernommen:
 - Sondenberichte werden unmittelbar am betreffenden Planeten als Stern mit Anzahl markiert
 - ausführliche Scanner-, Zeit- und Wiederholungshinweise wurden entfernt
 - technische Zustände erscheinen nur noch als kleine Punkte mit erklärendem Tooltip

 Aus Alpha 14 übernommen:
 - getrennte Schaltung für lokale Sondenerfassung und MariaDB-Übertragung
 - lokale Erfassung bleibt bei ausgeschalteter Übertragung vollständig aktiv
 - beim Einschalten werden auch ältere, noch nicht übertragene Berichte nachgereicht
 - erfolgreiche Serverübertragung wird je Bericht dauerhaft vermerkt

 Aus Alpha 13 übernommen:
 - die kurz eingeblendete Meldung „Planet Prospektiert!“ löst den Berichtabruf aus
 - die Nachrichtenübersicht dient zusätzlich als Sicherheitsnetz
 - jeder Bericht wird als eigene Rohmessung mit seinen tatsächlich genannten Merkmalen gespeichert
 - fehlende Merkmale bleiben unbekannt und werden weder als 0 noch als 100 Prozent behandelt
 - message_id und Berichtsfingerabdruck verhindern doppelte Messungen

 Aus Alpha 12 übernommen:
 - sichtbare Forschung mit „Forschen“, aber ohne Forschungsstufe, wird als Stufe 0 erkannt
 - alte gespeicherte Forschungswerte werden dadurch zuverlässig nach unten korrigiert
 - Forschungs- und Gebäudezeilen werden mit ihren jeweiligen Horizon-Klassen gelesen

 Aus Alpha 11 übernommen:
 - HASA startet nur noch im Hauptfenster und nicht zusätzlich in Horizon-Unterfenstern
 - doppelte Bereitschaftsanzeige neben einem bereits laufenden HASA wird verhindert

 Aus Alpha 10 übernommen:
 - Galaxiescanner zeigt Systemkoordinaten nur noch einmal
 - dauerhafte Aufnahme-, Zähler-, Warteschlangen- und Erklärungstexte entfernt
 - normale Speichervorgänge laufen still; sichtbar bleiben nur echte Fehler
 - API-Schlüssel-Knopf erscheint nur, wenn noch kein Schlüssel gespeichert ist

 Aus Alpha 9 übernommen:
 - große persönliche Datenbestände werden aktiv aus IndexedDB gelesen
 - Änderungen dieser Bestände werden direkt in IndexedDB geschrieben
 - der bisherige Tampermonkey-Bestand bleibt unverändert als Rückfallebene erhalten
 - kleine Einstellungen und der API-Schlüssel verbleiben im Tampermonkey-Speicher
 - bei einem IndexedDB-Fehler arbeitet HASA automatisch mit dem bisherigen Speicher weiter

 Aus Alpha 8 übernommen:
 - Galaxiedatenbank-Knopf und Galaxiescanner
 - gemeinsame Gruppe für Bau- und Forschungsalarm
 - dauerhafte Forschungs- und Gebäudestände beim Seitenwechsel
 - Bereitschaftsmodus für einen schnellen Horizon-Start

 Idee & Konzept:
   Styl

 Programmierung:
   ChatGPT

 Grundsatz:
   HASA informiert, analysiert und erinnert.
   HASA spielt nicht.

 Speicherung:
   Kleine Einstellungen und Geheimnisse: Tampermonkey GM-Speicher.
   Große persönliche Bestände: ab Alpha 9 aktive lokale IndexedDB.
   Fallback: Browser-localStorage, falls GM-Speicher nicht verfügbar ist.
==========================================================
*/


    // ===== [HASA-02] Startschutz, Version, Spielrunde und Dienstezustand =====
    // Horizon verwendet eingebettete Seitenbereiche. Ohne diese zusätzliche
    // Sicherung könnte Tampermonkey HASA dort ein zweites Mal starten.
    if (window.top !== window.self) return;
    if (window.location.origin !== HASA_CONFIG.HORIZON
            || !HASA_GAME_PATHS.includes(window.location.pathname)) return;

    // Fleet detail documents use the main.php path as well, but are not the
    // main game surface. Skip even if window.open copied active sessionStorage.
    const haaStartParameter = new URL(window.location.href).searchParams;
    if (haaStartParameter.get('cmd') === 'fleet'
            && haaStartParameter.get('subcmd') === 'view'
            && haaStartParameter.has('fleet_id')) return;

    // Fremdrassen: nicht als erreichbare Spielerziele im Explorer anzeigen.
    // Die Datensätze bleiben bewusst gespeichert, damit sie später z. B.
    // für einen Kampfsimulator oder Flottenvergleich genutzt werden können.
    const STAN_EXPLORER_AUSGEBLENDETE_KATEGORIEN = ['schwarm', 'arkane'];

    function istStanExplorerKategorieAusgeblendet(kategorie) {
        const normalisiert = normalisiereTechTreeText(kategorie).toLowerCase();
        return STAN_EXPLORER_AUSGEBLENDETE_KATEGORIEN.includes(normalisiert);
    }

    const HASA_SICHERE_FORSCHUNGS_IDS = new Set([
        'ASTROGATION', 'TERRAFORMINGTECH', 'TERRAFORMING',
        'PHYSICS', 'PSYCHOLOGY', 'NUCLEARPHYSICS', 'SOLARENERGYTECH'
    ]);

    // Die installierte Userscript-Metadatenversion ist die einzige Versionsquelle.
    const HASA_VERSION_RAW = typeof GM_info !== 'undefined' && GM_info && GM_info.script
        && GM_info.script.version ? String(GM_info.script.version) : '';
    const HASA_VERSION = HASA_VERSION_RAW
        ? HASA_VERSION_RAW.replace(/-alpha\.(\d+)$/i, ' Alpha $1')
        : 'Version unbekannt';
    const HASA_BUILD_LABEL = HASA_VERSION_RAW
        ? HASA_VERSION_RAW.replace(/-alpha\./i, '-alpha') + '-konfiguration'
        : 'Versionsangabe nicht verfügbar';
    // Die MariaDB und sämtliche Schreibendpunkte trennen Runde 7 und 8 jetzt
    // verbindlich. Schreibzugriffe gelten ausschließlich für die aktuelle Runde.
    const HASA_RUNDE_SERVERUEBERTRAGUNG_AKTIV = true;
    const STORAGE_GALASCAN_LETZTER_STAND = 'hasa_galascan_letzter_stand_v1_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_GALASCAN_API_KEY = 'hasa_galascan_api_key_v1';
    const STORAGE_PRDR_BERICHTE = 'hasa_prdr_berichte_v1_' + HASA_RUNDE_SCHLUESSEL;
    let galascannerServerStatus = null;
    let galascannerSendet = false;
    let HAA_GALASCAN_TIMER = null;
    let HAA_EXDR_SICHTUNG = null;
    let HAA_EXDR_REGISTER_BENUTZER = null;
    let HAA_EXDR_LISTENANSICHT = null;
    let HAA_EXDR_INDEXSTAND = null;
    const HASA_EXDR_SEITENGROESSE = 30;
    const HAA_EXDR_ARCHIV_ANFRAGEN = new Map();
    const galascannerWarteschlange = [];
    const galascannerVorgemerkt = new Set();
    let HAA_PRDR_BEOBACHTER = null;
    let HAA_PRDR_SCAN_TIMER = null;
    let HAA_PRDR_SCAN_GEPLANT = null;
    const HAA_PRDR_ABRUF_LAEUFT = new Set();
    const HAA_PRDR_URL_ZULETZT = new Map();
    let HAA_PRDR_STATUS = null;
    let HAA_PRDR_SENDET = false;
    const HAA_PRDR_SYSTEME = new Map();
    let HAA_AUTH_TIMER = null;
    let HAA_AUTH_ABFRAGE = null;
    let HAA_ANMELDEFENSTER = null;
    let HAA_ANMELDEHINWEIS = '';
    let HAA_AUTH_RUECKKEHR_INSTALLIERT = false;
    const HAA_SERVER_AUTH = {
        checkedAt: 0,
        authenticated: false,
        passwordChangeRequired: false,
        playerName: null,
        userId: null,
        isUserAdmin: false,
        csrf: null,
        error: null
    };


    // ===== [HASA-03] Serverkommunikation und Anmeldung =====
    function hasaJsonRequest(options) {
        return new Promise(function (resolve, reject) {
            GM_xmlhttpRequest({
                method: options.method || 'GET',
                url: options.url,
                timeout: options.timeout || 20000,
                anonymous: false,
                withCredentials: true,
                // HASA wurde als eigene Webseite angemeldet, nicht unter der Spielseite.
                ...(new URL(options.url).origin === HASA_WEB_ORIGIN
                    ? { cookiePartition: { topLevelSite: HASA_WEB_ORIGIN } } : {}),
                headers: options.headers || { 'Accept': 'application/json' },
                data: options.data,
                onload: function (response) {
                    let antwort = null;
                    try {
                        antwort = JSON.parse(response.responseText || '{}');
                    } catch (_) {
                        reject(new Error('Der HASA-Server lieferte keine gültige JSON-Antwort.'));
                        return;
                    }
                    if (response.status >= 200 && response.status < 300 && antwort.ok) {
                        resolve(antwort);
                        return;
                    }
                    const fehler = new Error(antwort.message || antwort.error || ('HTTP ' + response.status));
                    fehler.code = antwort.error || null;
                    fehler.status = response.status;
                    reject(fehler);
                },
                ontimeout: function () { reject(new Error('Zeitüberschreitung beim HASA-Server.')); },
                onerror: function () { reject(new Error('Netzwerkfehler beim HASA-Server.')); }
            });
        });
    }

    function verwerfeHasaServerAnmeldung(fehler) {
        HAA_SERVER_AUTH.checkedAt = Date.now();
        HAA_SERVER_AUTH.authenticated = false;
        HAA_SERVER_AUTH.passwordChangeRequired = false;
        HAA_SERVER_AUTH.playerName = null;
        HAA_SERVER_AUTH.userId = null;
        HAA_SERVER_AUTH.isUserAdmin = false;
        HAA_SERVER_AUTH.csrf = null;
        HAA_SERVER_AUTH.error = fehler || null;
    }

    function aktualisiereHasaServerAnmeldung(force) {
        const frisch = Date.now() - HAA_SERVER_AUTH.checkedAt < 30000;
        if (!force && frisch) return Promise.resolve(HAA_SERVER_AUTH);
        if (HAA_AUTH_ABFRAGE) return HAA_AUTH_ABFRAGE;
        HAA_AUTH_ABFRAGE = hasaJsonRequest({
            method: 'GET',
            url: HASA_AUTH_STATUS_URL + '?_=' + Date.now(),
            headers: { 'Accept': 'application/json' }
        }).then(function (antwort) {
            HAA_SERVER_AUTH.checkedAt = Date.now();
            HAA_SERVER_AUTH.authenticated = Boolean(antwort.authenticated);
            HAA_SERVER_AUTH.passwordChangeRequired = Boolean(antwort.password_change_required);
            HAA_SERVER_AUTH.playerName = antwort.user && antwort.user.player_name
                ? String(antwort.user.player_name) : null;
            HAA_SERVER_AUTH.userId = antwort.user && Number.isSafeInteger(antwort.user.id) && antwort.user.id > 0
                ? antwort.user.id : null;
            HAA_SERVER_AUTH.isUserAdmin = Boolean(antwort.user && antwort.user.is_user_admin);
            HAA_SERVER_AUTH.csrf = antwort.csrf ? String(antwort.csrf) : null;
            HAA_SERVER_AUTH.error = null;
            return HAA_SERVER_AUTH;
        }).catch(function (fehler) {
            // Ein Netz-/Serverfehler ist kein Nachweis für eine Abmeldung.
            // Schreibendpunkte prüfen Sitzung und CSRF weiterhin selbst.
            HAA_SERVER_AUTH.checkedAt = Date.now();
            HAA_SERVER_AUTH.error = fehler && fehler.message ? fehler.message : 'Anmeldestatus nicht erreichbar';
            return HAA_SERVER_AUTH;
        }).finally(function () {
            HAA_AUTH_ABFRAGE = null;
        });
        return HAA_AUTH_ABFRAGE;
    }

    function hasaServerSchreibbereit() {
        return HAA_SERVER_AUTH.authenticated
            && !HAA_SERVER_AUTH.passwordChangeRequired
            && Boolean(HAA_SERVER_AUTH.csrf)
            && Boolean(galascannerApiSchluessel(false));
    }

    function behandleHasaServerAuthFehler(fehler) {
        const code = fehler && fehler.code ? String(fehler.code) : '';
        if (code === 'login_required' || code === 'csrf_invalid'
                || code === 'password_change_required') {
            verwerfeHasaServerAnmeldung(fehler.message || code);
        }
    }

    function prdrNormalisiereText(wert) {
        return String(wert || '').replace(/\s+/g, ' ').trim();
    }

    function prdrKoordinateAusText(wert) {
        const fund = prdrNormalisiereText(wert).match(/\b(\d+)\s*:\s*(\d+)\s*:\s*(\d+)\b/);
        return fund ? fund[1] + ':' + fund[2] + ':' + fund[3] : null;
    }

    function prdrMessageIdAusUrl(url) {
        try {
            return new URL(url, window.location.href).searchParams.get('message_id') || null;
        } catch (_) {
            const fund = String(url || '').match(/[?&]message_id=([^&#]+)/i);
            return fund ? decodeURIComponent(fund[1]) : null;
        }
    }

    function prdrHash(text) {
        let hash = 2166136261;
        const quelle = String(text || '');
        for (let i = 0; i < quelle.length; i++) {
            hash ^= quelle.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return (hash >>> 0).toString(16).padStart(8, '0');
    }

    // Alpha28: Rohmeldungen zuerst erhalten; Fachauswertung folgt je Ereignistyp.
    function hasaFremdeDomAenderung(record) {
        const node = record.target;
        const el = node && (node.nodeType === 1 ? node : node.parentElement);
        if (el?.closest?.('#haa-box, .haa-exdr-lampe, .haa-exdr-archiv, .haa-exdr-wiederflug')) return false;
        // Insertion/removal of the overlay targets body, so inspect the changed nodes too.
        const changed = [...(record.addedNodes || []), ...(record.removedNodes || [])];
        return !changed.length || changed.some(n => !n.matches?.('#haa-box, #haa-box *, .haa-exdr-lampe, .haa-exdr-archiv, .haa-exdr-wiederflug'));
    }

    // ===== [HASA-04] Ressourcenschonende Hintergrundaufgaben =====
    // HAA_IDLE_BEGIN: nonurgent jobs yield between small work units; alarms never use this queue.
    const HAA_HINTERGRUND_JOBS = new Map();
    let HAA_HINTERGRUND_TICKET = null, HAA_HINTERGRUND_IDLE = false;
    let HAA_LETZTE_EINGABE = 0, HAA_HINTERGRUND_LISTENER = false;
    const HAA_HINTERGRUND_DOKUMENTE = new WeakMap();
    let HAA_HINTERGRUND_DOKUMENT_ID = 0;
    function hasaHintergrundDokumentKey(doc) {
        if (!HAA_HINTERGRUND_DOKUMENTE.has(doc)) HAA_HINTERGRUND_DOKUMENTE.set(doc, ++HAA_HINTERGRUND_DOKUMENT_ID);
        return HAA_HINTERGRUND_DOKUMENTE.get(doc);
    }
    function installiereHasaHintergrundplanung() {
        if (HAA_HINTERGRUND_LISTENER) return;
        HAA_HINTERGRUND_LISTENER = true;
        for (const event of ['pointerdown','pointermove','keydown','wheel','touchstart']) {
            document.addEventListener(event, function(){ HAA_LETZTE_EINGABE=Date.now(); }, {capture:true,passive:true});
        }
        document.addEventListener('visibilitychange', function(){ if(!document.hidden)fordereHasaLeerlaufAn(); });
    }
    function planeHasaHintergrundarbeit(key, work) {
        if (!istHasaFuerSitzungAktiv()) return;
        installiereHasaHintergrundplanung();
        HAA_HINTERGRUND_JOBS.set(key, work);
        fordereHasaLeerlaufAn();
    }
    function fordereHasaLeerlaufAn() {
        if (HAA_HINTERGRUND_TICKET !== null || !HAA_HINTERGRUND_JOBS.size || document.hidden || !istHasaFuerSitzungAktiv()) return;
        HAA_HINTERGRUND_IDLE = typeof window.requestIdleCallback === 'function';
        HAA_HINTERGRUND_TICKET = HAA_HINTERGRUND_IDLE
            ? window.requestIdleCallback(verarbeiteHasaLeerlauf)
            : setTimeout(function(){verarbeiteHasaLeerlauf({timeRemaining:()=>6});}, 100);
    }
    function verarbeiteHasaLeerlauf(deadline) {
        HAA_HINTERGRUND_TICKET = null;
        if (!istHasaFuerSitzungAktiv()) { HAA_HINTERGRUND_JOBS.clear(); return; }
        if (document.hidden) return;
        const inputPending = typeof navigator !== 'undefined' && navigator.scheduling?.isInputPending?.({includeContinuous:true});
        if (inputPending || Date.now()-HAA_LETZTE_EINGABE<200 || deadline.timeRemaining()<5) {
            // Delay retry while the user is active; never spin in the same frame.
            HAA_HINTERGRUND_IDLE=false;
            HAA_HINTERGRUND_TICKET=setTimeout(function(){HAA_HINTERGRUND_TICKET=null;fordereHasaLeerlaufAn();},100);
            return;
        }
        const [key,work]=HAA_HINTERGRUND_JOBS.entries().next().value || [];
        if(key!==undefined){HAA_HINTERGRUND_JOBS.delete(key);try{work();}catch(error){console.warn('HASA Hintergrundarbeit:',error);}}
        // One unit per idle callback, then give the browser control again.
        fordereHasaLeerlaufAn();
    }
    function stoppeHasaHintergrundarbeit() {
        HAA_HINTERGRUND_JOBS.clear();
        if(HAA_HINTERGRUND_TICKET!==null){
            if(HAA_HINTERGRUND_IDLE)window.cancelIdleCallback(HAA_HINTERGRUND_TICKET);
            else clearTimeout(HAA_HINTERGRUND_TICKET);
        }
        HAA_HINTERGRUND_TICKET=null;
    }
    // HAA_IDLE_END

    const HASA_EREIGNIS_KATALOG = [
        'Reiche Mineralvorkommen entdeckt', 'Reiche Metallvorkommen entdeckt',
        'Unterirdischer Treibstoffsee entdeckt', 'Treibstoffvorkommen erschöpft', 'Abschirmungsverbesserung',
        'Meteorit abgefangen', 'Hohe Geburtenrate nach Stromausfall',
        'Laserkristalle', 'Hirnsteigerungsdroge', 'Motivationsvideo verfügbar', 'Motivationsvideo abgespielt',
        'Planet durchläuft Zeitanomalie', 'Soldatenaustauschprogramm',
        'Quantenfluktuation im Subraumlager', 'Treibstoffnebel entdeckt', 'Planet zerbrochen',
        'Fliegender Händler', 'Schiffsangebot auf dem Schwarzmarkt',
        'Waffenangebot auf dem Schwarzmarkt', 'Schwarzmarktangebot von Weltraumschrott',
        'Mietanfrage der Handelsgilde', 'Sektenführer erschienen', 'Sektenführer verschwunden',
        'Galaktische Generalamnestie', 'Insider Handel', 'Bruchlandung eines Raketenschlittens',
        'Erhöhte Energieausbeute durch Sonnenfleckenaktivität',
        'Wassereinbruch in Mineralmine', 'Wassereinbruch in Metallmine', 'Wassereinbruch repariert', 'Wassereinbruch in Metallmine repariert', 'Wassereinbruch in Mineralmine repariert', 'Radioaktivitätsleck', 'Reaktorkernschmelze',
        'Meteoriteneinschlag', 'Schwächung der Verteidigungsbereitschaft',
        'Zwischenfall auf Testgelände', 'Polsprung', 'Ausbruch einer Seuche',
        'Seuche erfolgreich bekämpft', 'Quarantäne zur Seuchenbekämpfung', 'Seuche verbreitet sich',
        'Kollision mit Weltraummüll', 'Globale Subraumanomalie',
        'Laserkristalle vom Hund gefressen', 'Laserkristalle zerfallen',
        'Geisterflotte nähert sich', 'Angriff von Geisterflotte', 'Mietvertrag gekündigt',
        'Motivationsvideo verschlampt', 'Vorbeiziehender Komet', 'Komet in Sonne gestürzt',
        'Komet dank Beschuss in Sonne gestürzt', 'Gravitationswelle wirft Planet aus Umlaufbahn',
        'Gravitationswelle zwingt Planet in andere Umlaufbahn',
        'Gravitationswelle wirft Planet aus Umlaufbahn - Science-Ologen als Betrüger entlarvt',
        'Roboterfehlfunktion', 'Roboteraufstand weitet sich aus', 'Heimweh auf Kolonie',
        'Rebellion der Kolonisten', 'Düstere Vorahnungen', 'Science-Ologen verhört',
        'Science-Ologen mit kleiner Spende bedacht', 'Ungenügende Rohstoffreserven für Science-Ologen',
        'Science-Ologen retten Planeten', 'Die Gildenversammlung',
        'Effizienzverbesserung des Reaktors möglich',
        'Technologischer Durchbruch', 'Technischer Durchbruch', 'Technologische Durchbrüche', 'Technische Durchbrüche', 'Treffen des Gildenvorstandes'
    , 'Motivationsvideo verliert Wirkung'];

    // ===== [HASA-05] Ereignisregister, Nachrichten und Durchbrüche =====
    const STORAGE_EREIGNIS_REGISTER = 'hasa_ereignisregister_v1_' + HASA_RUNDE_SCHLUESSEL;
    const HAA_EREIGNIS_DOKUMENTE = new Map();
    const HAA_EREIGNIS_FRAMES = new Map();
    let HAA_EREIGNIS_TIMER = null;
    let HAA_EREIGNIS_ANZEIGE_TIMER = null;
    let HAA_EREIGNIS_FEHLER = null;

    function ereignisPosition(text) {
        const fund = String(text || '').match(/\b(\d+)\s*:\s*(\d+)\s*:\s*(\d+)\b/);
        if (!fund) return null;
        const galaxy = Number(fund[1]), system = Number(fund[2]), orbit = Number(fund[3]);
        return galaxy >= 1 && galaxy <= 255 && system >= 0 && system <= 99999 && orbit >= 1 && orbit <= 255
            ? { galaxy: galaxy, system: system, orbit: orbit } : null;
    }

    function ereignisZeilenMeta(link) {
        const zeile = link.closest('tr');
        const cells = zeile ? Array.from(zeile.cells || []) : [];
        const zeitText = cells[0] ? prdrNormalisiereText(ereignisOriginaltext(cells[0])) : '';
        if (cells.length < 4 || !cells[2].contains(link)
            || !/\d{2}\.\d{2}\.\d{4}\s+\d{2}:\d{2}:\d{2}/.test(zeitText)) return {};
        const ort = Array.from(cells[1].querySelectorAll('div')).reverse().find(node=>ereignisPosition(node.textContent)) || cells[1];
        const ortText = ort ? prdrNormalisiereText(ort.textContent) : '';
        const name = ortText.replace(/\s*\(\s*\d+\s*:\s*\d+\s*:\s*\d+\s*\)\s*$/, '').trim();
        // textContent alone joins words across BR, e.g. TechnologischerDurchbruch.
        const subject=prdrNormalisiereText(ereignisOriginaltext(link));
        const position=ereignisPosition(ortText);
        const sender=ereignisOriginaltext(cells[1]).split('\n').map(line=>prdrNormalisiereText(line)).filter(Boolean)[0]||'';
        const researchNotice=/^Techn(?:ologischer|ischer|ologische|ische) Durchbr(?:uch|üche)$/i.test(subject)
            && sender==='Forschungszentrum' && Boolean(position);
        const exdrZiel = /^Neues System erforscht(?:!|$)/i.test(subject)
            && /^Abt\.\s*Aufklärung$/i.test(sender)
            ? hasaExdrZielAusText(ereignisOriginaltext(cells[2])) : null;
        return { subject: subject, position: position, exdrZiel,
            positionName: name || null, reportedTimeText: zeitText,
            systemEvent: link.classList.contains('MessageReportEvent') || researchNotice || (sender==='Energiebehörde' && Boolean(position) && ['Atommüll wird gelagert','Atommüll in der Sonne entsorgt','Atommüll versteckt','Entsorgungsrakete abgestürzt'].includes(subject)) };
    }

    let HAA_DURCHBRUCH_ABRUF=false;
    const HAA_DURCHBRUCH_VERSUCHE=new Map();
    async function ladeHasaDurchbruchBericht(adresse,meta) {
        const owner=ereignisScannerBenutzer();
        if(!owner || !meta.systemEvent || !/^Techn(?:ologischer|ischer|ologische|ische) Durchbr(?:uch|üche)$/i.test(meta.subject||'') || HAA_DURCHBRUCH_ABRUF)return;
        const e=(laden(STORAGE_EREIGNIS_REGISTER,[])||[]).find(e=>String(e.ownerId)===String(owner) && e.round===HASA_RUNDE && e.messageId===adresse.messageId);
        if(!e || (e.observations||[]).some(o=>o.kind==='report'))return;
        const key=owner+':'+adresse.messageId;
        if(Date.now()-(HAA_DURCHBRUCH_VERSUCHE.get(key)||0)<60000)return;
        HAA_DURCHBRUCH_VERSUCHE.set(key,Date.now());HAA_DURCHBRUCH_ABRUF=true;
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
        try {
            // Only a validated same-origin message action=view URL; no buttons submitted.
            const reply=await fetch(adresse.url,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:{Accept:'text/html'}});
            if(!reply.ok)return;
            const html=await reply.text();if(ereignisScannerBenutzer()!==owner)return;
            const parsed=new DOMParser().parseFromString(html,'text/html');
            const body=parsed.querySelector('.MessageContainer');if(!body)return;
            const scope=document.importNode(body,true);
            const header=Array.from(scope.querySelectorAll('td.MessageTableCell a[href]')).find(a=>{
                const u=ereignisNachrichtenUrl(a.getAttribute('href'),adresse.url);return u && u.messageId===adresse.messageId;
            });
            if(!header || ereignisZeilenMeta(header).subject!==meta.subject)return;
            erfasseGeoeffnetenHasaBericht(document,scope,true,adresse.url);
        } catch(_) { /* Existing overview stays stored; next visible visit may retry. */ }
        finally {clearTimeout(timer);HAA_DURCHBRUCH_ABRUF=false;}
    }

    function erfasseGeoeffnetenHasaBericht(doc, scopeVorgabe, auchEntfernt, basisUrl) {
        const scope = scopeVorgabe || doc.querySelector('.MessageContainer');
        if (!scope || !ereignisIstSpieltext(scope, Boolean(auchEntfernt))) return false;
        const links = Array.from(scope.querySelectorAll('td.MessageTableCell a[href]')).filter(function (a) {
            return ereignisNachrichtenUrl(a.getAttribute('href'), basisUrl || doc.location.href)
                && ereignisZeilenMeta(a).subject;
        });
        if (links.length !== 1) return false;
        const link = links[0];
        const adresse = ereignisNachrichtenUrl(link.getAttribute('href'), basisUrl || doc.location.href);
        const meta = ereignisZeilenMeta(link);
        const headerRow=link.closest('tr');
        const bodies=Array.from(scope.querySelectorAll('td.MessageTableCellLeft')).filter(function(td){
            return !headerRow.contains(td) && !td.contains(headerRow) && !td.closest('.MessageTableNavigation')
                && prdrNormalisiereText(td.textContent).length>20 && ereignisIstSpieltext(td,Boolean(auchEntfernt));
        });
        const koerper=bodies.find(function(td){return td.getAttribute('width')==='608';})
            || bodies.sort(function(a,b){return b.textContent.length-a.textContent.length;})[0];
        if(!koerper)return false;

        registriereHasaEreignis(ereignisOriginaltext(koerper),
            Object.assign({}, meta, { headerText: ereignisOriginaltext(link.closest('tr')),
                messageId: adresse.messageId, kind: 'report', sourceUrl: adresse.url }));
        return true;
    }

    function ereignisVergleichstext(text) {
        return prdrNormalisiereText(text).normalize('NFKC').toLocaleLowerCase('de-DE')
            .replace(/[!.,:;?"„“”']/g, '').replace(/\s+/g, ' ').trim();
    }

    function erkenneHasaEreignis(text) {
        const normal = ereignisVergleichstext(text);
        // Spezifische Folgemeldungen haben Vorrang vor allgemeinen Titeln.
        const passend = HASA_EREIGNIS_KATALOG.filter(function (titel) {
            const muster = ereignisVergleichstext(titel);
            return (' ' + normal + ' ').includes(' ' + muster + ' ');
        }).sort(function (a, b) { return b.length - a.length; });
        if (passend.length) return passend[0];
        if (/neue laserkristalle entdeckt/.test(normal)) return 'Laserkristalle';
        if (/hirnsteigerungsdrogen gefunden/.test(normal)) return 'Hirnsteigerungsdroge';
        return null;
    }

    function ereignisScannerBenutzer() {
        return istHasaFuerSitzungAktiv() && HAA_SERVER_AUTH.authenticated
            && !HAA_SERVER_AUTH.passwordChangeRequired && HAA_SERVER_AUTH.userId
            ? String(HAA_SERVER_AUTH.userId) : null;
    }

    function ereignisNachrichtenUrl(href, basis) {
        try {
            const url = new URL(href, basis || window.location.href);
            if (url.origin !== window.location.origin || url.searchParams.get('cmd') !== 'message'
                || url.searchParams.get('action') !== 'view'
                || !url.searchParams.get('message_id')) return null;
            return { messageId: url.searchParams.get('message_id'), url: url.href };
        } catch (_) { return null; }
    }

    function ereignisIstSpieltext(element, auchEntfernt) {
        if (!element || element.nodeType !== 1 || element.closest('#haa-box')) return false;
        if (element.closest('script,style,noscript,template,[hidden],[aria-hidden="true"]')) return false;
        if (auchEntfernt && !element.isConnected) return true;
        const win = element.ownerDocument.defaultView;
        if (!win) return false;
        for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
            const stil = win.getComputedStyle(node);
            if (stil.display === 'none' || stil.visibility === 'hidden') return false;
        }
        return true;
    }

    function ereignisOriginaltext(element) {
        const kopie = element.cloneNode(true);
        const originalKinder = Array.from(element.querySelectorAll('*'));
        const kopieKinder = Array.from(kopie.querySelectorAll('*'));
        originalKinder.forEach(function (node, index) {
            if (!ereignisIstSpieltext(node, true)) kopieKinder[index].remove();
        });
        kopie.querySelectorAll('script,style,noscript,template,#haa-box,.haa-stored-mark,.haa-video-lock,input,select,textarea,[hidden],[aria-hidden="true"]').forEach(function (node) { node.remove(); });
        kopie.querySelectorAll('br,p,div,li,tr,td,th,h1,h2,h3,h4,section,article').forEach(function (node) {
            node.prepend(element.ownerDocument.createTextNode('\n'));
            node.append(element.ownerDocument.createTextNode('\n'));
        });
        // Textinhalt erhalten, nur Layout-Leerraum normalisieren; niemals als HTML anzeigen.
        return String(kopie.textContent || '').replace(/\r\n?/g, '\n')
            .split('\n').map(function (line) { return line.replace(/[ \t\f]+/g, ' ').trim(); }).join('\n')
            .replace(/\n{3,}/g, '\n\n').trim();
    }

    function vereinigeHasaEreignisRegister(a, b) {
        const result = new Map();
        [a, b].forEach(function (liste) {
            (Array.isArray(liste) ? liste : []).forEach(function (eintrag) {
                if (!eintrag || !eintrag.id || !Array.isArray(eintrag.observations)) return;
                const alt = result.get(eintrag.id);
                if (!alt) { result.set(eintrag.id, Object.assign({}, eintrag, { observations: eintrag.observations.slice() })); return; }
                eintrag.observations.forEach(function (sichtung) {
                    if (!alt.observations.some(function (s) { return s.kind === sichtung.kind && s.rawText === sichtung.rawText; })) alt.observations.push(sichtung);
                });
                if (!alt.eventType && eintrag.eventType) alt.eventType = eintrag.eventType;
                ['position', 'planetName', 'subject', 'reportedTimeText', 'systemEvent'].forEach(function (key) {
                    if (eintrag[key] != null && alt[key] == null) alt[key] = eintrag[key];
                });
            });
        });
        return Array.from(result.values());
    }

    function registriereHasaEreignis(text, meta) {
        const pruefeAscension=/^Aufstiegspfad Enthüllt$/i.test(meta.subject||'');
        const ascensionVorher=pruefeAscension&&hasaAscensionFreigeschaltet();
        const ownerId = ereignisScannerBenutzer();
        if (!ownerId || !prdrNormalisiereText(text)) return false;
        // Auch erneut gelesene Spielberichte können den persönlichen EXDR-Stand ergänzen.
        if (meta.messageId && meta.exdrZiel && speichereHasaExdrAnkunft(ownerId, meta.exdrZiel, meta.reportedTimeText)) {
            planePrdrPruefung();
        }
        const typ = erkenneHasaEreignis(meta.subject || '') || erkenneHasaEreignis(text);
        if (!meta.messageId && !typ) return false;
        const identitaet = meta.messageId ? 'message:' + meta.messageId
            : 'text:' + prdrHash(prdrNormalisiereText(text));
        const id = HASA_RUNDE + ':' + ownerId + ':' + identitaet;
        const bisher = laden(STORAGE_EREIGNIS_REGISTER, []);
        const register = vereinigeHasaEreignisRegister(bisher, []);
        // Ohne Nachrichtenkennung Text zusätzlich vergleichen: Hash allein genügt nicht.
        let eintrag = register.find(function (e) {
            return (e.id === id || (!meta.messageId && e.id.startsWith(id + ':collision:'))) && (meta.messageId || e.observations.some(function (s) {
                return prdrNormalisiereText(s.rawText) === prdrNormalisiereText(text);
            }));
        });
        const neueMetadaten = Boolean(eintrag && ((meta.position && !eintrag.position)
            || (meta.subject && meta.subject!==eintrag.subject) || (meta.systemEvent && !eintrag.systemEvent) || (typ && typ!==eintrag.eventType)));
        if (eintrag && !neueMetadaten && eintrag.observations.some(function (s) {
            return s.kind === meta.kind && s.rawText === text;
        })) return false;
        const jetzt = new Date().toISOString();
        const zeit = text.match(/\b\d{2}\.\d{2}\.\d{4}\s+\d{2}:\d{2}(?::\d{2})?\b/);
        const planet = text.match(/(?:Kolonie|Planeten?)\s+["„“]([^"„“”]+)["“”]/i);
        const sichtung = {
            kind: meta.kind, rawText: text, capturedAt: jetzt,
            reportedTimeText: meta.reportedTimeText || (zeit ? zeit[0] : null), // Keine unbewiesene Zeitzone annehmen.
            headerText: meta.headerText || null,
            sourceUrl: meta.sourceUrl || null
        };
        if (!eintrag) {
            const gleich = register.filter(function (e) { return e.id === id || e.id.startsWith(id + ':collision:'); }).length;
            eintrag = {
                id: gleich ? id + ':collision:' + gleich : id, round: HASA_RUNDE, ownerId: ownerId,
                messageId: meta.messageId || null, eventType: typ,
                planetName: planet ? planet[1] : null, firstCapturedAt: jetzt,
                identityCertain: Boolean(meta.messageId), visibility: 'private', observations: []
            };
            register.push(eintrag);
        }
        if (!eintrag.observations.some(function (s) { return s.kind === sichtung.kind && s.rawText === sichtung.rawText; })) {
            eintrag.observations.push(sichtung);
        }
        if (typ) eintrag.eventType = typ;
        if (planet) eintrag.planetName = planet[1];
        if (meta.position) eintrag.position = meta.position;
        if (meta.positionName) eintrag.planetName = meta.positionName;
        if (meta.subject) eintrag.subject = meta.subject;
        if (meta.reportedTimeText) eintrag.reportedTimeText = meta.reportedTimeText;
        if (meta.systemEvent) eintrag.systemEvent = true;
        try {
            speichern(STORAGE_EREIGNIS_REGISTER, register);
            if (!meta.exdrZiel && uebernehmeHasaExdrAnkunft(eintrag)) planePrdrPruefung();
            uebernehmeHasaAsfiEreignis(eintrag);
            hasaProductionEvent(eintrag);
            planeHasaEventSync();
            if(pruefeAscension&&!ascensionVorher&&hasaAscensionFreigeschaltet())setTimeout(function(){if(istHasaFuerSitzungAktiv())baueBox();},0);
            HAA_EREIGNIS_FEHLER = null;
        } catch (fehler) {
            HAA_EREIGNIS_FEHLER = 'Meldung konnte lokal nicht gespeichert werden.';
            console.warn('HASA Ereignisregister:', fehler);
            return false;
        }
        clearTimeout(HAA_EREIGNIS_ANZEIGE_TIMER);
        HAA_EREIGNIS_ANZEIGE_TIMER = setTimeout(aktualisiereHasaEreignisAnzeige, 150);
        return true;
    }

    function scanneHasaEreignisKnoten(root, basis, auchEntfernt) {
        if (!ereignisScannerBenutzer() || !root || root.nodeType !== 1) return;
        const container = root.closest('.MessageContainer') || root.querySelector('.MessageContainer');
        if (container && erfasseGeoeffnetenHasaBericht(root.ownerDocument, container, auchEntfernt)) return;
        const links = Array.from(root.querySelectorAll('a[href]'));
        if (root.matches('a[href]')) links.unshift(root);
        links.forEach(function (link) {
            if (!ereignisIstSpieltext(link, auchEntfernt)) return;
            const adresse = ereignisNachrichtenUrl(link.getAttribute('href'), basis);
            if (!adresse) return;
            let zeile = link.closest('tr,li');
            // Eine äußere Layouttabelle mit mehreren Nachrichten ist kein Einzelbericht.
            if (zeile && new Set(Array.from(zeile.querySelectorAll('a[href]')).map(function (a) {
                const u = ereignisNachrichtenUrl(a.getAttribute('href'), basis); return u && u.messageId;
            }).filter(Boolean)).size > 1) zeile = null;
            if (!zeile) zeile = link;
            if (link.closest('.MessageTableNavigation')) return;
            const meta = ereignisZeilenMeta(link);
            registriereHasaEreignis(ereignisOriginaltext(zeile), Object.assign({}, meta, {
                messageId: adresse.messageId, kind: 'overview', sourceUrl: adresse.url
            }));
            ladeHasaDurchbruchBericht(adresse,meta);
        });
        // Kurze Einblendungen ohne Nachrichtenkennung bleiben als unsichere Sichtung erhalten.
        const kandidaten = [root].concat(Array.from(root.querySelectorAll('p,td,li,div')));
        kandidaten.forEach(function (node) {
            if (!ereignisIstSpieltext(node, auchEntfernt) || node.querySelector('a[href]')) return;
            if (node.children.length && !node.matches('p,td,li')) return;
            const text = ereignisOriginaltext(node);
            if (text.length > 2000 || !erkenneHasaEreignis(text)) return;
            // In einer verlinkten Nachrichtenzeile keine zweite, kennungslose Kopie anlegen.
            const umgebung = node.closest('tr,li');
            if (umgebung && Array.from(umgebung.querySelectorAll('a[href]')).some(function (a) {
                return ereignisNachrichtenUrl(a.getAttribute('href'), basis);
            })) return;
            registriereHasaEreignis(text, { kind: 'notice', sourceUrl: basis });
        });
    }



    // ===== [HASA-06] Händlerangebote: Bewertung und farbliche Markierung =====
    // HAA_HAENDLER_START – read-only comparison of visible Horizon offers.
    // Richtkurs: four units of metal = two units of minerals = one unit of fuel.
    const HASA_HAENDLER_RICHTKURS = Object.freeze({metall:4,mineral:2,treibstoff:1});
    const HASA_HAENDLER_TOLERANZ = 2;
    const HAA_HAENDLER_MARKIERUNGEN = new Map();

    function hasaHaendlerAngebot(text) {
        const number = "([0-9]+(?:['’.\\u00a0\\u202f ][0-9]{3})*)";
        const resource = '(Metall|Eisen(?:erz)?|Mineral(?:e|ien)?|Treibstoff)';
        const pattern = new RegExp('^Bis zu '+number+' '+resource+' für nur '+number+' '+resource+'\\.?$', 'i');
        const m = String(text||'').trim().replace(/\s+/g,' ').match(pattern);
        if(!m)return null;
        const key = name => /^mineral/i.test(name)?'mineral':/^(?:metall|eisen)/i.test(name)?'metall':'treibstoff';
        const amount=Number(m[1].replace(/[^0-9]/g,'')),price=Number(m[3].replace(/[^0-9]/g,''));
        const receive=key(m[2]),pay=key(m[4]);
        if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(price)||amount<=0||price<=0||receive===pay)return null;
        const fair=amount*HASA_HAENDLER_RICHTKURS[pay]/HASA_HAENDLER_RICHTKURS[receive];
        const saving=fair-price, pct=saving/fair*100;
        // Exact inclusive tolerance; comparison is relative to the reference cost.
        const level=pct>HASA_HAENDLER_TOLERANZ+1e-9?'gut':pct< -HASA_HAENDLER_TOLERANZ-1e-9?'schlecht':'gleich';
        return {level,fair,saving,pct,receive,pay};
    }

    function hasaHaendlerMarkierungEntfernen(link,state) {
        if(link.style.getPropertyValue('color')===state.appliedColor){
            if(state.color)link.style.setProperty('color',state.color,state.priority);
            else link.style.removeProperty('color');
        }
        if(link.getAttribute('title')===state.appliedTitle){
            if(state.title===null)link.removeAttribute('title');
            else link.setAttribute('title',state.title);
        }
        HAA_HAENDLER_MARKIERUNGEN.delete(link);
    }

    function maleHasaHaendlerangebote(doc) {
        if(!doc?.body)return;
        const seen=new Set(),scope=doc.querySelector('.MessageContainer');
        if(scope){
            const header=Array.from(scope.querySelectorAll('td.MessageTableCell a.MessageReportEvent[href]')).find(link=>
                prdrNormalisiereText(link.textContent)==='Fliegender Händler'&&ereignisIstSpieltext(link,false)&&ereignisNachrichtenUrl(link.getAttribute('href'),doc.location.href));
            const address=header&&ereignisNachrichtenUrl(header.getAttribute('href'),doc.location.href);
            if(address){
                const colors={gut:'#7cff8b',gleich:'#83d9ff',schlecht:'#ff9292'};
                const names={metall:'Metall',mineral:'Minerale',treibstoff:'Treibstoff'};
                const fmt=(n,d=0)=>n.toLocaleString('de-DE',{maximumFractionDigits:d});
                for(const link of scope.querySelectorAll('a.MessageReportResponse[href]')){
                    const body=link.closest('td.MessageTableCellLeft');
                    if(!body||!ereignisIstSpieltext(link,false))continue;
                    let response;
                    try{response=new URL(link.getAttribute('href'),doc.location.href);}catch(_){continue;}
                    if(response.origin!==new URL(address.url).origin||response.searchParams.get('cmd')!=='message'||response.searchParams.get('action')!=='respond'||response.searchParams.get('message_id')!==address.messageId)continue;
                    const offer=hasaHaendlerAngebot(link.textContent);
                    if(!offer)continue; // Leave decline, robbery and unknown wording untouched.
                    seen.add(link);
                    let state=HAA_HAENDLER_MARKIERUNGEN.get(link);
                    if(!state){
                        state={color:link.style.getPropertyValue('color'),priority:link.style.getPropertyPriority('color'),title:link.getAttribute('title')};
                        HAA_HAENDLER_MARKIERUNGEN.set(link,state);
                    }
                    const verdict=offer.level==='gut'?'Günstig':offer.level==='schlecht'?'Teuer':'Gleichwertig';
                    const delta=offer.saving===0?'entspricht dem Richtpreis':fmt(Math.abs(offer.saving),2)+' '+names[offer.pay]+(offer.saving>0?' günstiger':' teurer');
                    const title=verdict+' · Richtpreis '+fmt(offer.fair,2)+' '+names[offer.pay]+' · '+delta+' ('+fmt(Math.abs(offer.pct),1)+' %) · Richtkurs Metall : Minerale : Treibstoff = 4 : 2 : 1, Toleranz ±2 %';
                    link.style.setProperty('color',colors[offer.level],'important');
                    state.appliedColor=link.style.getPropertyValue('color');
                    state.appliedTitle=(state.title?state.title+' · ':'')+title;
                    link.setAttribute('title',state.appliedTitle);
                }
            }
        }
        for(const [link,state] of HAA_HAENDLER_MARKIERUNGEN){
            if(!link.isConnected||(link.ownerDocument===doc&&!seen.has(link)))hasaHaendlerMarkierungEntfernen(link,state);
        }
    }
    // HAA_HAENDLER_END


    // ===== [HASA-07] Ereignisscanner und Registeranzeige =====
    function scanneHasaEreignisDokument(doc, besucht) {
        if (!doc || !doc.body || besucht.has(doc)) return;
        besucht.add(doc);
        schuetzeHasaMotivationsvideos(doc);
        maleHasaHaendlerangebote(doc);
        const adresse = ereignisNachrichtenUrl(doc.location.href, window.location.href);
        const echterBericht = ereignisScannerBenutzer() && erfasseGeoeffnetenHasaBericht(doc);
        if (echterBericht) { /* tatsächlichen Berichtscope bereits erfasst */ }
        else if (adresse && ereignisScannerBenutzer()) {
            registriereHasaEreignis(ereignisOriginaltext(doc.body), {
                messageId: adresse.messageId, kind: 'report', sourceUrl: adresse.url
            });
        } else scanneHasaEreignisKnoten(doc.body, doc.location.href, false);
        if (!HAA_EREIGNIS_DOKUMENTE.has(doc)) {
            const observer = new MutationObserver(function (records) {
                if (!ereignisScannerBenutzer()) {
                    if(records.some(hasaFremdeDomAenderung))maleHasaHaendlerangebote(doc);
                    return;
                }
                let relevant = false;
                records.forEach(function (record) {
                    const ziel = record.target.nodeType === 1 ? record.target : record.target.parentElement;
                    if (!hasaFremdeDomAenderung(record)) return;
                    relevant = true;
                    if (!ereignisNachrichtenUrl(doc.location.href, window.location.href)) {
                        record.addedNodes.forEach(function (node) {
                            scanneHasaEreignisKnoten(node, doc.location.href, true);
                        });
                    }
                });
                // Textänderungen und bereits geöffnete Berichte ebenfalls übernehmen.
                if (relevant) planeHasaHintergrundarbeit('ereignis-dom-'+hasaHintergrundDokumentKey(doc), function(){if(doc.body){scanneHasaEreignisDokument(doc,new Set());maleHasaProduktion();markiereHasaGespeicherteBerichte();}});
            });
            observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src'] });
            HAA_EREIGNIS_DOKUMENTE.set(doc, observer);
        }
        Array.from(doc.querySelectorAll('iframe,frame')).forEach(function (frame) {
            if (!ereignisIstSpieltext(frame, false)) return;
            if (!HAA_EREIGNIS_FRAMES.has(frame)) {
                const beimLaden = function () {
                    if (!istHasaFuerSitzungAktiv()) return;
                    try { scanneHasaEreignisDokument(frame.contentDocument, new Set()); } catch (_) {}
                };
                frame.addEventListener('load', beimLaden);
                HAA_EREIGNIS_FRAMES.set(frame, beimLaden);
            }
            try { scanneHasaEreignisDokument(frame.contentDocument, besucht); } catch (_) { /* fremde Herkunft bleibt unberührt */ }
        });
    }

    function pruefeHasaEreignisse() {
        if (!istHasaFuerSitzungAktiv()) return;
        for (const [doc, observer] of HAA_EREIGNIS_DOKUMENTE) {
            try {
                if (doc !== document && (!doc.defaultView || !doc.defaultView.frameElement || !doc.defaultView.frameElement.isConnected
                    || doc.defaultView.frameElement.contentDocument !== doc)) {
                    observer.disconnect(); HAA_EREIGNIS_DOKUMENTE.delete(doc);
                }
            } catch (_) { observer.disconnect(); HAA_EREIGNIS_DOKUMENTE.delete(doc); }
        }
        for (const [frame, handler] of HAA_EREIGNIS_FRAMES) {
            if (!frame.isConnected) { frame.removeEventListener('load', handler); HAA_EREIGNIS_FRAMES.delete(frame); }
        }
        for (const doc of Array.from(HAA_VIDEO_SCHUTZ.keys())) {
            try {
                if (doc !== document && (!doc.defaultView || !doc.defaultView.frameElement || !doc.defaultView.frameElement.isConnected
                    || doc.defaultView.frameElement.contentDocument !== doc)) stoppeHasaVideoSchutz(doc);
            } catch (_) { stoppeHasaVideoSchutz(doc); }
        }
        scanneHasaEreignisDokument(document, new Set());
        const owner = ereignisScannerBenutzer();
        const exdrNachlesen = owner && owner !== HAA_EXDR_REGISTER_BENUTZER;
        HAA_EXDR_REGISTER_BENUTZER = owner;
        let exdrErgaenzt = false;
        (laden(STORAGE_EREIGNIS_REGISTER, []) || []).forEach(function(e){
            if (exdrNachlesen && uebernehmeHasaExdrAnkunft(e)) exdrErgaenzt = true;
            if(e && (hasaWaterSubjects().includes(e.subject) || e.subject==='Motivationsvideo verliert Wirkung' || e.subject==='Treibstoffvorkommen erschöpft'))hasaProductionEvent(e);
            if(e && e.subject==='Motivationsvideo abgespielt'){
                const start=hasaMotivationStartzeit(e.reportedTimeText);
                if(start!==null && start+3600000>Date.now())hasaProductionEvent(e);
            }
        });
        if (exdrErgaenzt) planePrdrPruefung();
        aktualisiereHasaEreignisAnzeige();
        markiereHasaGespeicherteBerichte();
        maleHasaProduktion();
    }

    function installiereHasaEreignisScanner() {
        if (HAA_EREIGNIS_TIMER) return;
        (laden(STORAGE_EREIGNIS_REGISTER, []) || []).forEach(function(e) {
            uebernehmeHasaAsfiEreignis(e);
            if(e && (['Motivationsvideo abgespielt','Motivationsvideo verliert Wirkung'].includes(e.subject) || hasaWaterSubjects().includes(e.subject))) hasaProductionEvent(e);
        });
        pruefeHasaEreignisse();
        HAA_EREIGNIS_TIMER = setInterval(function(){planeHasaHintergrundarbeit('ereignisse',pruefeHasaEreignisse);}, 30000);
    }

    function stoppeHasaEreignisScanner() {
        HAA_HAENDLER_MARKIERUNGEN.forEach((state,link)=>hasaHaendlerMarkierungEntfernen(link,state));
        Array.from(HAA_VIDEO_SCHUTZ.keys()).forEach(stoppeHasaVideoSchutz);
        HAA_EREIGNIS_DOKUMENTE.forEach(function (observer) { observer.disconnect(); });
        HAA_EREIGNIS_DOKUMENTE.clear();
        HAA_EREIGNIS_FRAMES.forEach(function (handler, frame) { frame.removeEventListener('load', handler); });
        HAA_EREIGNIS_FRAMES.clear();
        clearInterval(HAA_EREIGNIS_TIMER); HAA_EREIGNIS_TIMER = null;
        clearTimeout(HAA_EREIGNIS_ANZEIGE_TIMER); HAA_EREIGNIS_ANZEIGE_TIMER = null;
    }

    function baueHasaEreignisRegisterHtml() {
        const ownerId = ereignisScannerBenutzer();
        if (!ownerId) return '<div>Bitte bei HASA anmelden und den Startpasswortwechsel abschließen.</div>';
        const liste = laden(STORAGE_EREIGNIS_REGISTER, []);
        const eigene = (Array.isArray(liste) ? liste : []).filter(function (e) {
            return e.ownerId === ownerId && e.round === HASA_RUNDE;
        });
        let html = '<div>' + eigene.length + ' Meldungen · Runde ' + esc(HASA_RUNDE) + '</div>';
        if (HAA_EREIGNIS_FEHLER) html += '<div style="color:#FF7777;">' + esc(HAA_EREIGNIS_FEHLER) + '</div>';
        if (!eigene.length) html += '<div style="margin-top:6px;">Noch keine Meldungen erfasst. Nachrichtenübersicht oder Bericht in Horizon öffnen.</div>';
        // Anzeige begrenzen, gespeicherten Bestand niemals abschneiden.
        eigene.slice(-100).reverse().forEach(function (e) {
            const voll = e.observations.filter(function (s) { return s.kind === 'report'; });
            const s = voll.length ? voll[voll.length - 1] : e.observations[e.observations.length - 1];
            html += '<details style="margin-top:6px;border-top:1px solid #444;padding-top:5px;">'
                + '<summary style="cursor:pointer;overflow-wrap:anywhere;">' + esc(e.eventType || e.subject || 'Noch nicht zugeordnet')
                + (e.planetName ? ' · ' + esc(e.planetName) : '') + '</summary>'
                + (e.position ? '<div>' + esc(e.position.galaxy + ':' + e.position.system + ':' + e.position.orbit) + '</div>' : '')
                + '<div style="color:#aaa;">' + esc(s.reportedTimeText || 'Spielzeit nicht erkannt')
                + ' · ' + (voll.length ? 'Bericht sichtbar erfasst' : 'Meldung erfasst')
                + (!e.identityCertain ? ' · ohne Nachrichtenkennung' : '') + '</div>'
                + '<div style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:4px;">' + esc(s.rawText) + '</div>'
                + '</details>';
        });
        if (eigene.length > 100) html += '<div>Letzte 100 Meldungen angezeigt; der vollständige Bestand bleibt gespeichert.</div>';
        return baueHasaAsfiListeHtml() + html;
    }

    function aktualisiereHasaEreignisAnzeige() {
        aktualisiereHasaGebaeudeWarnung();
        aktualisiereHasaHaendlerWarnung();
        aktualisiereHasaVideoErinnerung();
        aktualisiereHasaAbfallWarnung();
        const element = document.getElementById('haa-ereignis-register');
        if (!element) return;
        const html = baueHasaEreignisRegisterHtml();
        if (element.dataset.inhalt === html) return;
        element.dataset.inhalt = html;
        element.innerHTML = html;
    }


    // ===== [HASA-08] ASFI-Sichtungen und Historie =====
    const STORAGE_ASFI_LISTE = 'hasa_asfi_liste_v1_' + HASA_RUNDE_SCHLUESSEL;

    function hasaAsfiZeitKey(text) {
        const f = String(text || '').match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}:\d{2}:\d{2})$/);
        return f ? f[3] + f[2] + f[1] + f[4].replace(/:/g, '') : null;
    }

    function vereinigeHasaAsfiListen(a, b) {
        const map = new Map();
        [a, b].forEach(function (liste) {
            (Array.isArray(liste) ? liste : []).forEach(function (row) {
                if (!row || !row.id || !Array.isArray(row.history)) return;
                const alt = map.get(row.id);
                if (!alt) { map.set(row.id, Object.assign({}, row, { history: row.history.slice() })); return; }
                row.history.forEach(function (sicht) {
                    if (!alt.history.some(function (s) { return s.id === sicht.id; })) alt.history.push(sicht);
                });
                if (String(row.updatedAt || '') > String(alt.updatedAt || '')) {
                    alt.current = row.current; alt.updatedAt = row.updatedAt;
                }
            });
        });
        return Array.from(map.values());
    }

    function uebernehmeHasaAsfiEreignis(e) {
        if (!e || !e.messageId || !e.systemEvent || e.subject !== 'Planet zerbrochen' || !e.position) return;
        const owner = ereignisScannerBenutzer();
        if (!owner || e.ownerId !== owner) return;
        const rows = vereinigeHasaAsfiListen(laden(STORAGE_ASFI_LISTE, []), []);
        const id = HASA_RUNDE + ':' + owner + ':' + e.position.galaxy + ':' + e.position.system + ':' + e.position.orbit;
        let row = rows.find(function (r) { return r.id === id; });
        if (row && row.history.some(function (s) { return s.id === e.id; })) return;
        if (!row) {
            row = { id: id, round: HASA_RUNDE, ownerId: owner, position: e.position, history: [] };
            rows.push(row);
        }
        const sight = { id: e.id, kind: 'event', type: 'ASFI', formerName: e.planetName || null,
            eventTimeText: e.reportedTimeText || null, capturedAt: e.firstCapturedAt,
            status: 'Ereignisnachweis', ruler: null, planetName: null };
        const current = row.current;
        const altKey = current && hasaAsfiZeitKey(current.eventTimeText);
        const neuKey = hasaAsfiZeitKey(sight.eventTimeText);
        // Wieder eingelesene ältere Ereignisse und nachträglich ergänzte Metadaten
        // drehen einen danach tatsächlich beobachteten Zustand nicht zurück.
        const spaetereSichtung = current && current.kind === 'scan'
            && current.capturedAt >= sight.capturedAt;
        const ereignisTag = neuKey ? Date.UTC(Number(neuKey.slice(0,4)), Number(neuKey.slice(4,6))-1, Number(neuKey.slice(6,8))) : null;
        const scanZeit = current && current.kind === 'scan' ? Date.parse(current.capturedAt) : NaN;
        // Zwei volle Kalendertage Abstand sind auch ohne bekannte Spielzeitzone eindeutig.
        const nachweislichAlterBericht = ereignisTag !== null && Number.isFinite(scanZeit)
            && scanZeit - ereignisTag > 2 * 86400000;
        row.history.push(sight);
        if (!spaetereSichtung && !nachweislichAlterBericht && !(altKey && neuKey && neuKey < altKey)) row.current = sight;
        row.updatedAt = new Date().toISOString();
        speichern(STORAGE_ASFI_LISTE, rows);
    }

    function aktualisiereHasaAsfiAusScan(scan) {
        const owner = ereignisScannerBenutzer();
        if (!owner || !scan || !scan.safeToStore || scan.state !== 'visible') return;
        const rows = vereinigeHasaAsfiListen(laden(STORAGE_ASFI_LISTE, []), []);
        let changed = false;
        (scan.planets || []).forEach(function (planet) {
            const type = String(planet.type || '').toUpperCase();
            if (!type || type === 'UNKNOWN') return;
            const id = HASA_RUNDE + ':' + owner + ':' + scan.galaxy + ':' + scan.system + ':' + planet.orbit;
            let row = rows.find(function (r) { return r.id === id; });
            if (!row && type !== 'ASFI') return;
            if (!row) {
                row = { id: id, round: HASA_RUNDE, ownerId: owner,
                    position: { galaxy: scan.galaxy, system: scan.system, orbit: planet.orbit }, history: [] };
                rows.push(row);
            }
            const ruler = planet.ruler && !/^(?:[-–—]+|unbesiedelt|unbewohnt|niemand|keiner|unknown)$/i.test(String(planet.ruler).trim())
                ? planet.ruler : null;
            const signatur = JSON.stringify([type, planet.name || null, ruler]);
            if (row.current && row.current.kind === 'scan' && row.current.signature === signatur) {
                row.current.lastConfirmedAt = scan.observedAt || new Date().toISOString();
                row.updatedAt = row.current.lastConfirmedAt; changed = true; return;
            }
            const sight = { id: 'scan:' + (scan.observedAt || new Date().toISOString()) + ':' + prdrHash(signatur),
                signature: signatur, kind: 'scan', type: type, planetName: planet.name || null,
                ruler: ruler, capturedAt: scan.observedAt || new Date().toISOString(),
                lastConfirmedAt: scan.observedAt || new Date().toISOString(),
                status: type === 'ASFI' ? (ruler ? 'Besiedelt / Herrscher gemeldet' : 'In Galaxieansicht bestätigt')
                    : 'An dieser Position anderer Typ bestätigt' };
            row.history.push(sight); row.current = sight; row.updatedAt = new Date().toISOString(); changed = true;
        });
        // Fehlende Umlaufbahn ist kein Nachweis für Verschwinden oder einen Zielort.
        if (changed) { speichern(STORAGE_ASFI_LISTE, rows); aktualisiereHasaEreignisAnzeige(); }
    }

    function hasaAsfiAlterTage(sight) {
        const key = hasaAsfiZeitKey(sight.eventTimeText);
        // Kalenderalter ist näherungsweise; die Spielzeitzone bleibt unbewiesen.
        const zeit = key ? Date.UTC(Number(key.slice(0,4)), Number(key.slice(4,6))-1, Number(key.slice(6,8)))
            : Date.parse(sight.lastConfirmedAt || sight.capturedAt);
        return Number.isFinite(zeit) ? Math.max(0, Math.floor((Date.now() - zeit) / 86400000)) : null;
    }

    function projiziereHasaAsfiInLokalenScan(scan) {
        const owner = ereignisScannerBenutzer();
        if (!owner || !scan || scan.state !== 'visible') return scan;
        const kopie = Object.assign({}, scan, { planets: (scan.planets || []).map(function (p) { return Object.assign({}, p); }) });
        (laden(STORAGE_ASFI_LISTE, []) || []).forEach(function (row) {
            if (row.ownerId !== owner || row.round !== HASA_RUNDE || !row.current
                || row.current.kind !== 'event' || row.current.type !== 'ASFI'
                || row.position.galaxy !== scan.galaxy || row.position.system !== scan.system) return;
            const alt = kopie.planets.find(function (p) { return p.orbit === row.position.orbit; });
            const neu = { orbit: row.position.orbit, name: 'Asteroidenfeld (Ereignisnachweis)', type: 'ASFI',
                ruler: null, alliance: null, status: 'Planet zerbrochen', changedByEvent: true };
            if (alt) Object.assign(alt, neu); else kopie.planets.push(neu);
        });
        return kopie;
    }

    function baueHasaAsfiListeHtml() {
        const owner = ereignisScannerBenutzer();
        if (!owner) return '';
        const rows = (laden(STORAGE_ASFI_LISTE, []) || []).filter(function (r) {
            return r.ownerId === owner && r.round === HASA_RUNDE && r.current;
        }).sort(function (a,b) {
            return a.position.galaxy-b.position.galaxy || a.position.system-b.position.system || a.position.orbit-b.position.orbit;
        });
        const active = rows.filter(function (r) { return r.current.type === 'ASFI'; });
        let html = '<div style="margin:5px 0 10px;padding-bottom:8px;border-bottom:1px solid #777;">'
            + '<b style="color:#FFD27C;">☄ ASFI-Liste (lokal) · ' + active.length + ' bekannte Positionen</b>';
        if (!active.length) html += '<div>Noch kein ASFI mit sicherer Position erfasst.</div>';
        active.forEach(function (r) {
            const s = r.current, age = hasaAsfiAlterTage(s);
            html += '<div style="margin-top:6px;overflow-wrap:anywhere;"><b>'
                + esc(r.position.galaxy + ':' + r.position.system + ':' + r.position.orbit) + '</b>'
                + (s.planetName ? ' · ' + esc(s.planetName) : s.formerName ? ' · aus ' + esc(s.formerName) : '')
                + '<div>' + esc(s.status) + (s.ruler ? ' · ' + esc(s.ruler) : '') + '</div>'
                + '<div style="color:' + (age !== null && age >= 14 ? '#FFD27C' : '#aaa') + ';">'
                + (s.eventTimeText ? esc(s.eventTimeText) + ' · ' : '')
                + (age === null ? 'Alter unbekannt' : 'Beobachtung ca. ' + age + ' Tage alt')
                + (age !== null && age >= 14 ? ' · erneut prüfen (ungefähre Lebensdauer 14–21 Tage)' : '')
                + '</div></div>';
        });
        const alte = rows.filter(function (r) { return r.current.type !== 'ASFI'; });
        if (alte.length) {
            html += '<details style="margin-top:6px;"><summary>Frühere ASFI-Positionen · ' + alte.length + '</summary>';
            alte.forEach(function (r) {
                html += '<div>' + esc(r.position.galaxy + ':' + r.position.system + ':' + r.position.orbit)
                    + ' · jetzt ' + esc(r.current.type) + ' (Sichtung) · Historie erhalten</div>';
            });
            html += '</details>';
        }
        return html + '</div>';
    }



    // ===== [HASA-09] Ereignisübertragung und Produktionsspeicher =====
    const STORAGE_PRODUCTION_TRACKER = 'hasa_production_tracker_v1_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_PRODUCTION_SAMPLES = 'hasa_production_samples_v1_' + HASA_RUNDE_SCHLUESSEL;
    let HAA_EVENT_SYNC_BUSY = false;
    let HAA_EVENT_SYNC_TIMER = null;
    let HAA_EVENT_SYNC_RETRY = null;
    let HAA_PRODUCTION_TIMER = null;
    let HAA_MOTIVATION_END_TIMER = null;
    let HAA_EVENT_SYNC_ERROR = null;
    const HAA_GAME_MARKS = new Map();
    const HAA_GAME_SLOT_TITLES = new Map();
    const HAA_RATE_MARKS = new Set();

    function hasaEventPayload(e) {
        const reports = (e.observations || []).filter(function (s) { return s.kind === 'report'; });
        const first = (e.observations || [])[0];
        return { round: e.round, expected_user_id: Number(e.ownerId), message_id: e.messageId,
            subject: e.subject || e.eventType || 'Unbekannte Meldung', event_type: e.eventType || null,
            system_event: Boolean(e.systemEvent), position: e.position || null, planet_name: e.planetName || null,
            reported_time_text: e.reportedTimeText || (first && first.reportedTimeText) || null,
            captured_at: e.firstCapturedAt, details: (reports.length ? reports[reports.length - 1].rawText : '')
                + ((e.stateComparisons||[]).length ? '\n\n[HASA Zustandsvergleich]\n'+e.stateComparisons.join('\n') : '') || null };
    }

    function hasaEventRevision(e) { return prdrHash(JSON.stringify(hasaEventPayload(e))); }

    function hasaEventServerBestaetigt(e) {
        if (!e || !e.serverStoredAt || e.serverRevision !== hasaEventRevision(e)) return false;
        if (/Planet Prospektiert/i.test(e.subject || e.eventType || '')) {
            return (laden(STORAGE_PRDR_BERICHTE, []) || []).some(function (p) { return p.messageId === e.messageId && p.serverUploadedAt; });
        }
        return true;
    }

    function planeHasaEventSync() {
        if (!istHasaFuerSitzungAktiv()) return;
        clearTimeout(HAA_EVENT_SYNC_TIMER);
        HAA_EVENT_SYNC_TIMER = setTimeout(verarbeiteHasaEventSync, 350);
    }

    async function verarbeiteHasaEventSync() {
        if (HAA_EVENT_SYNC_BUSY || !istHasaFuerSitzungAktiv() || !hasaServerSchreibbereit()) return;
        const owner = ereignisScannerBenutzer();
        if (!owner) return;
        HAA_EVENT_SYNC_BUSY = true;
        try {
            let budget = 25;
            const events = (laden(STORAGE_EREIGNIS_REGISTER, []) || []).filter(function (e) {
                return e.ownerId === owner && e.round === HASA_RUNDE && e.messageId && e.subject && e.reportedTimeText
                    && (e.subject !== 'Planet zerbrochen' || e.position)
                    && (!e.serverStoredAt || e.serverRevision !== hasaEventRevision(e));
            });
            for (const e of events) {
                if (--budget < 0 || ereignisScannerBenutzer() !== owner || !hasaServerSchreibbereit()) break;
                const revision = hasaEventRevision(e);
                const response = await hasaJsonRequest({ method: 'POST', url: HASA_EVENT_API,
                    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json',
                        'X-HASA-Key': galascannerApiSchluessel(false), 'X-HASA-CSRF': HAA_SERVER_AUTH.csrf },
                    data: JSON.stringify(hasaEventPayload(e)) });
                const stored = response.stored;
                if (!stored || stored.durable !== true || stored.message_id !== e.messageId
                    || Number(stored.owner_user_id) !== Number(owner) || stored.round !== HASA_RUNDE) throw new Error('Unvollständige Speicherbestätigung');
                if (ereignisScannerBenutzer() !== owner) break;
                const now = laden(STORAGE_EREIGNIS_REGISTER, []) || [];
                const current = now.find(function (r) { return r.id === e.id; });
                if (current && hasaEventRevision(current) === revision) {
                    current.serverStoredAt = new Date().toISOString(); current.serverRevision = revision;
                    speichern(STORAGE_EREIGNIS_REGISTER, now);
                    markiereHasaGespeicherteBerichte();
                }
            }
            for (const sample of (laden(STORAGE_PRODUCTION_SAMPLES, []) || []).filter(function (s) { return s.ownerId === owner && !s.serverStoredAt; })) {
                if (--budget < 0 || ereignisScannerBenutzer() !== owner || !hasaServerSchreibbereit()) break;
                const response = await hasaJsonRequest({ method: 'POST', url: HASA_PRODUCTION_API,
                    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json',
                        'X-HASA-Key': galascannerApiSchluessel(false), 'X-HASA-CSRF': HAA_SERVER_AUTH.csrf },
                    data: JSON.stringify(sample.payload) });
                const stored = response.stored;
                if (!stored || stored.durable !== true || stored.sample_id !== sample.id
                    || Number(stored.owner_user_id) !== Number(owner) || stored.round !== HASA_RUNDE) throw new Error('Unvollständige Produktionsbestätigung');
                if (ereignisScannerBenutzer() !== owner) break;
                const samples = laden(STORAGE_PRODUCTION_SAMPLES, []) || [];
                const current = samples.find(function (s) { return s.id === sample.id; });
                if (current) { current.serverStoredAt = new Date().toISOString(); speichern(STORAGE_PRODUCTION_SAMPLES, samples); }
            }
            HAA_EVENT_SYNC_ERROR = null;
        } catch (error) {
            HAA_EVENT_SYNC_ERROR = error.message || 'Übertragung noch nicht bestätigt';
            behandleHasaServerAuthFehler(error);
            console.warn('HASA Ereignisübertragung:', HAA_EVENT_SYNC_ERROR);
        } finally {
            HAA_EVENT_SYNC_BUSY = false;
            markiereHasaGespeicherteBerichte();
        }
    }


    // ===== [HASA-10] Offene Entscheidungen, Atomabfall =====
    // HAA_ACTIONABLE_BEGIN: every original message is a separate pending decision.
    function hasaOffeneAbfallMeldungen(now) {
        const owner=ereignisScannerBenutzer();if(!owner)return [];
        now=Number.isFinite(now)?now:Date.now();
        const events=(laden(STORAGE_EREIGNIS_REGISTER,[])||[]).filter(e=>String(e.ownerId)===String(owner)&&e.round===HASA_RUNDE&&e.systemEvent&&e.messageId&&['Atommüll wird gelagert','Atommüll in der Sonne entsorgt','Atommüll versteckt'].includes(e.subject));
        const unique=new Map();for(const e of events)unique.set(String(e.messageId),e);
        const ordered=[...unique.values()].map(e=>({e,at:hasaMotivationStartzeit(e.reportedTimeText)})).filter(x=>x.at===null||x.at<=now).sort((a,b)=>(a.at??Infinity)-(b.at??Infinity)||String(a.e.messageId).localeCompare(String(b.e.messageId),undefined,{numeric:true}));
        const pending=[];
        const position=e=>e.position?[e.position.galaxy,e.position.system,e.position.orbit].join(':'):null;
        for(const {e,at} of ordered){
            if(e.subject==='Atommüll wird gelagert'){pending.push({event:e,at,ambiguous:false,closed:false});continue;}
            if(at===null||!position(e))continue;
            const candidates=pending.filter(x=>!x.closed&&x.at!==null&&x.at<at&&position(x.event)===position(e));
            if(e.subject==='Atommüll versteckt'){
                // Verstecken erledigt die bis dahin offenen Ladungen der Kolonie.
                for(const candidate of candidates){
                    candidate.closed=true;
                    candidate.confirmation=e.messageId;
                }
                continue;
            }
            if(candidates.length===1){candidates[0].closed=true;candidates[0].confirmation=e.messageId;}
            else if(candidates.length>1){
                // One distinct confirmation settles one load, even if the original ID is unknown.
                candidates.forEach(x=>{x.ambiguous=true;});
                candidates[0].closed=true;candidates[0].confirmation=e.messageId;
            }
        }
        return pending;
    }
    function baueHasaAbfallWarnungHtml() {
        const rows=hasaOffeneAbfallMeldungen().filter(x=>!x.closed);if(!rows.length)return '';
        let html='<strong>⚠ Atommüll: '+rows.length+' Meldung'+(rows.length===1?'':'en')+' noch zu bearbeiten</strong><ul style="margin:4px 0;padding-left:20px">';
        for(const x of rows){const e=x.event,p=e.position;html+='<li>'+esc(e.planetName||'Planet unbekannt')+(p?' ('+esc([p.galaxy,p.system,p.orbit].join(':'))+')':'')+(x.ambiguous?' · eine Ladung offen; Ursprungs-ID noch nicht eindeutig':' · '+esc(e.reportedTimeText||'Zeit unbekannt')+' · Meldung '+esc(e.messageId))+'</li>';}
        return html+'</ul><div>Entscheidung in der ursprünglichen Spielnachricht treffen. Einzel-Löschung ist gesperrt. Bauplatz je Ladung: vorläufig 200 ts bei Fission 2 und 500 ts bei Fission 3.</div><a href="' + esc(HASA_GAME_MESSAGES_URL) + '" style="color:#9dcbff">Nachrichten im Spiel öffnen</a>';
    }
    function aktualisiereHasaAbfallWarnung() {
        const node=document.getElementById('haa-abfall-warnung');if(!node)return;
        const html=baueHasaAbfallWarnungHtml();node.hidden=!html;
        if(node.dataset.inhalt!==html){node.dataset.inhalt=html;node.innerHTML=html;}
    }

    // ===== [HASA-11] Händlerablauf und letzte Stunde =====
    // HAA_TRADER_WARNING_BEGIN: 24 Stunden laut Horizon-Wiki; keine automatische Handelsaktion.
    const STORAGE_HAENDLER_WARNUNGEN = 'hasa_haendler_warnungen_v1_' + HASA_RUNDE_SCHLUESSEL;
    const HASA_HAENDLER_DAUER = 24 * 3600000;
    function hasaHaendlerWarnmodell(records, owner, round, now) {
        if (!owner) return [];
        const seen=new Set(), events=[];
        for(const e of (Array.isArray(records)?records:[])){
            if(!e || String(e.ownerId)!==String(owner) || e.round!==round || !e.systemEvent || !e.messageId
                || !['Fliegender Händler','Handel mit fliegendem Händler'].includes(e.subject))continue;
            const p=e.position;
            if(!p || !Number.isInteger(p.galaxy) || p.galaxy<1 || !Number.isInteger(p.system) || p.system<0
                || !Number.isInteger(p.orbit) || p.orbit<1)continue;
            const at=hasaMotivationStartzeit(e.reportedTimeText), id=String(e.messageId);
            if(at===null || at>now || at<=now-HASA_HAENDLER_DAUER || seen.has(id))continue;
            seen.add(id);
            events.push({e,at,id,pos:[p.galaxy,p.system,p.orbit].join(':')});
        }
        events.sort((a,b)=>a.at-b.at || Number(a.e.subject!=='Fliegender Händler')-Number(b.e.subject!=='Fliegender Händler'));
        const pending=[];
        for(const item of events){
            if(item.e.subject==='Fliegender Händler'){
                pending.push({...item,endsAt:item.at+HASA_HAENDLER_DAUER,closed:false});
            }else{
                // Eine bestätigte Transaktion beendet genau einen passenden Besuch.
                for(let i=pending.length-1;i>=0;i--){
                    const offer=pending[i];
                    if(!offer.closed && offer.pos===item.pos && item.at>=offer.at && item.at<offer.endsAt){
                        offer.closed=true;break;
                    }
                }
            }
        }
        return pending.filter(x=>!x.closed && x.endsAt>now && x.endsAt-now<=3600000)
            .sort((a,b)=>a.endsAt-b.endsAt);
    }
    function hasaHaendlerWarnungen(now) {
        return hasaHaendlerWarnmodell(laden(STORAGE_EREIGNIS_REGISTER,[]),ereignisScannerBenutzer(),HASA_RUNDE,now);
    }
    function baueHasaHaendlerWarnungHtml(rows=hasaHaendlerWarnungen(Date.now()),now=Date.now()) {
        if(!rows.length)return '';
        let html='<strong>⚠ Händler läuft bald ab!</strong>';
        for(const x of rows){
            html+='<div style="margin-top:3px;">'+esc(x.e.planetName||'Planet unbekannt')+' ('+esc(x.pos)+') · noch '
                +Math.max(1,Math.ceil((x.endsAt-now)/60000))+' Min. (laut Wiki-Frist)</div>';
        }
        return html+'<a href="' + esc(HASA_GAME_MESSAGES_URL) + '" style="color:#9dcbff;">Nachrichten im Spiel öffnen</a>';
    }
    function aktualisiereHasaHaendlerWarnung() {
        const now=Date.now(),owner=ereignisScannerBenutzer();
        const rows=owner?hasaHaendlerWarnungen(now):[];
        const node=document.getElementById('haa-haendler-warnung');
        if(node){
            const html=baueHasaHaendlerWarnungHtml(rows,now);node.hidden=!html;
            if(node.dataset.inhalt!==html){node.dataset.inhalt=html;node.innerHTML=html;}
        }
        if(!rows.length || !document.body)return;
        // Persistente Quittierung: nur ein Ton pro Besuch, auch nach erneutem Laden.
        const old=laden(STORAGE_HAENDLER_WARNUNGEN,{})||{};
        const acknowledged=Object.fromEntries(Object.entries(old).filter(([,expiry])=>Number.isFinite(expiry)&&expiry>now-HASA_HAENDLER_DAUER));
        const fresh=rows.filter(x=>!Object.prototype.hasOwnProperty.call(acknowledged,owner+':'+x.id));
        if(!fresh.length)return;
        for(const x of fresh)acknowledged[owner+':'+x.id]=x.endsAt;
        speichern(STORAGE_HAENDLER_WARNUNGEN,acknowledged);
        const details=fresh.map(x=>(x.e.planetName||x.pos)+' – noch '+Math.max(1,Math.ceil((x.endsAt-now)/60000))+' Min.').join('; ');
        zeigeHasaAlarmBanner('Händler läuft bald ab! '+details,true);
        spieleAlarmfolge(1);
    }
    // HAA_TRADER_WARNING_END


    // ===== [HASA-12] Gebäudeüberwachung, Abriss und Meteoritenschäden =====
    // HAA_BUILDING_LOSS_BEGIN — private local observations, no automatic game action.
    const HAA_GEBAEUDE_DOKUMENT = Date.now().toString(36)+':'+Math.random().toString(36).slice(2);
    const HASA_ABRISS_FRIST = 120000;
    function hasaGebaeudeOrt() {
        const selector=document.querySelector('select.PlanetSelectBox');
        const name=prdrNormalisiereText(selector?.selectedOptions?.[0]?.textContent || document.querySelector('.ResPlanetName')?.textContent || '');
        if(!name)return null;
        const positions=new Set();
        for(const node of document.querySelectorAll('.TickPlanetEntry[onmouseover]')){
            const m=String(node.getAttribute('onmouseover')||'').match(/CAPTION\s*,\s*['"](\d+\s*:\s*\d+\s*:\s*\d+)\s*-\s*([^'"]+)['"]/i);
            if(m && prdrNormalisiereText(m[2])===name)positions.add(m[1].replace(/\s/g,''));
        }
        return positions.size===1?{name,pos:[...positions][0]}:null;
    }
    function hasaGebaeudeStufe(kopf) {
        if(!kopf?.matches('.BldClsRow')||kopf.closest('#haa-box'))return null;
        const body=kopf.closest('tr')?.nextElementSibling;
        if(!body?.matches('tr.BldClsBody'))return null;
        const line=prdrNormalisiereText(kopf.textContent);
        const m=line.match(/^(.+?)\s*\(([a-z0-9_-]{2,50})\s*-\s*Ausbaustufe\s+(\d{1,3})\)$/i);
        if(m){
            let level=Number(m[3]);
            if(/wird gebaut/i.test(line)||istLaufenderBau(kopf,body))level=Math.max(0,level-1);
            return {id:m[2].toUpperCase(),name:prdrNormalisiereText(kopf.querySelector('b,strong')?.textContent||m[1]),level};
        }
        // Zero only with a real internal identifier AND the game's disabled demolition control.
        if(/^[a-z][a-z0-9_-]{1,49}$/.test(line) && Array.from(body.querySelectorAll('a.SystemGfxButtonDisabled')).some(a=>
            prdrNormalisiereText(a.textContent)==='Sprengen' && /Level zu niedrig/i.test(a.getAttribute('onmouseover')||''))){
            return {id:line.toUpperCase(),name:line,level:0};
        }
        return null;
    }
    function hasaGebaeudeSpeicher(owner) {
        return 'hasa_gebaeude_warnungen_v1_'+HASA_RUNDE_SCHLUESSEL+'_'+owner;
    }
    function hasaGebaeudeStand(owner) {
        const key=hasaGebaeudeSpeicher(owner),generation=techTreeAktuellerStandKey();
        const raw=laden(key,null);
        const state=raw&&typeof raw==='object'?JSON.parse(JSON.stringify(raw)):{};
        state.levels=state.levels||{};state.intents=state.intents||{};state.warnings=state.warnings||{};
        if(state.generation!==generation){
            state.levels={};state.intents={};delete state.resetIntent;state.generation=generation;
        }
        return {key,state};
    }
    function hasaGebaeudeAbrissKlick(event) {
        if(!event.isTrusted||!istHasaFuerSitzungAktiv())return;
        const link=event.target?.closest?.('a.SystemGfxButton[onclick]');
        // The game changes this exact text only while checkedCmd's confirmation is armed.
        if(!link||link.classList.contains('SystemGfxButtonDisabled')||prdrNormalisiereText(link.textContent)!=='Sicher ?'
            ||!/Gebäuderückbau/i.test(link.getAttribute('onmouseover')||''))return;
        const cmd=String(link.getAttribute('onclick')||'').match(/^\s*checkedCmd\s*\(\s*this\s*,\s*event\s*,\s*'([^']+)'\s*\)\s*;?\s*$/);
        if(!cmd)return;
        let u;try{u=new URL(cmd[1],location.href);}catch(_){return;}
        if(u.origin!==location.origin||u.pathname!==location.pathname||u.searchParams.get('cmd')!=='building'
            ||u.searchParams.get('send')!=='sent'||!u.searchParams.get('subcmd')||!u.searchParams.get('name')||!u.searchParams.get('target'))return;
        const body=link.closest('tr.BldClsBody'), row=body?.previousElementSibling?.querySelector('.BldClsRow');
        const owner=ereignisScannerBenutzer(),ort=hasaGebaeudeOrt(),item=hasaGebaeudeStufe(row);
        if(!owner||!ort||!item||item.level<1)return;
        const {key,state}=hasaGebaeudeStand(owner);
        state.intents[ort.pos+'|'+item.id]={from:item.level,at:Date.now(),doc:HAA_GEBAEUDE_DOKUMENT};
        // Save before navigating; this only observes the original click.
        speichern(key,state);
    }
    function hasaGebaeudeResetKlick(event) {
        if(!event.isTrusted||!istHasaFuerSitzungAktiv()||!istAscensionSeite())return;
        const btn=event.target?.closest?.('.AscConfirmOk'),dialog=btn?.closest('dialog');
        if(!btn||btn.disabled||!dialog?.open||!/\b(?:Account|Spielstand)\s+(?:komplett\s+)?zurücksetzen\b/i.test(prdrNormalisiereText(dialog.textContent)))return;
        const owner=ereignisScannerBenutzer();if(!owner)return;
        const {key,state}=hasaGebaeudeStand(owner);
        state.resetIntent={at:Date.now(),doc:HAA_GEBAEUDE_DOKUMENT};speichern(key,state);
    }
    function hasaGebaeudeVergleiche(state,ort,items,now,doc) {
        let changed=false;
        if(state.resetIntent){
            const r=state.resetIntent;
            if(now-r.at>600000||r.at>now){delete state.resetIntent;changed=true;}
            else if(r.doc!==doc){
                state.levels={};state.intents={};delete state.resetIntent;changed=true;
            }
        }
        for(const [id,p] of Object.entries(state.intents)){
            if(!p||now-p.at>HASA_ABRISS_FRIST||p.at>now){delete state.intents[id];changed=true;}
        }
        for(const item of Object.values(items)){
            if(!item||!Number.isInteger(item.level)||item.level<0)continue;
            const key=ort.pos+'|'+item.id, before=state.levels[key], intent=state.intents[key];
            if(intent&&intent.doc===doc)continue; // old page is still showing the pre-action state
            if(before&&before.level>item.level){
                // Exactly one observed, confirmed demolition may explain only one lost level.
                const covered=intent&&intent.from<=before.level&&intent.from>item.level?1:0;
                const lost=before.level-item.level-covered;
                if(lost>0){
                    const wid='loss:'+key+':'+now+':'+before.level+':'+item.level;
                    state.warnings[wid]={kind:'loss',planet:ort.name,pos:ort.pos,name:item.level===0?before.name:item.name,
                        from:before.level,to:item.level,lost,covered,at:now,ack:false,notified:false};
                    changed=true;
                }
            }
            if(intent){delete state.intents[key];changed=true;} // first fresh observed result, even if request failed
            if(!before||before.level!==item.level||before.name!==item.name){
                state.levels[key]={level:item.level,name:item.level===0&&before?before.name:item.name};changed=true;
            }
        }
        return changed;
    }
    function hasaGebaeudeAusSeite(items) {
        const owner=ereignisScannerBenutzer(),ort=hasaGebaeudeOrt();
        if(!owner||!ort||!Object.values(items).some(Boolean))return;
        const {key,state}=hasaGebaeudeStand(owner);
        if(hasaGebaeudeVergleiche(state,ort,items,Date.now(),HAA_GEBAEUDE_DOKUMENT)){
            speichern(key,state);
            aktualisiereHasaGebaeudeWarnung();
        }
    }
    function hasaMeteorSchaden(event) {
        const reports=(event.observations||[]).filter(x=>x.kind==='report');
        for(const report of reports.slice().reverse()){
            const raw=String(report.rawText||'');
            const tail=raw.match(/Betroffene Gebäude\s*:\s*([\s\S]*?)(?:\n\s*---|\n\s*Raumüberwachung|$)/i);
            if(tail){
                const matches=[...tail[1].matchAll(/\b([A-Z][A-Z0-9_-]{2,49})\s+(\d{1,3})\s+([^\n]+?)(?=\s+[A-Z][A-Z0-9_-]{2,49}\s+\d{1,3}\s+|\n|$)/g)];
                if(matches.length)return {kind:'damage',details:matches.map(m=>m[3].trim()+' ('+m[1]+')').join('; ')};
                if(/^\s*(?:keine(?: Gebäude)?|keine Schäden|[-–])\s*[.!]?\s*$/i.test(tail[1]))return {kind:'none'};
            }
            if(/(?:keine Gebäude (?:sind )?betroffen|keine Gebäudeschäden|keine Schäden an den Gebäuden (?:entstanden|festgestellt))/i.test(raw))return {kind:'none'};
        }
        return {kind:'possible'};
    }
    function hasaMeteorWarnungen(state,events,owner,now) {
        let changed=false;
        for(const e of (Array.isArray(events)?events:[])){
            if(!e||String(e.ownerId)!==String(owner)||e.round!==HASA_RUNDE||!e.systemEvent||!e.messageId||e.subject!=='Meteoriteneinschlag')continue;
            const id='meteor:'+e.messageId,old=state.warnings[id],evidence=hasaMeteorSchaden(e);
            if(old?.kind===evidence.kind || old?.kind==='damage'&&evidence.kind!=='damage')continue;
            const p=e.position,pos=p?[p.galaxy,p.system,p.orbit].join(':'):'';
            state.warnings[id]={kind:evidence.kind,details:evidence.details||'',planet:e.planetName||'Planet unbekannt',
                pos,at:hasaMotivationStartzeit(e.reportedTimeText)??now,
                ack:evidence.kind==='none',notified:false};
            changed=true;
        }
        return changed;
    }
    function hasaGebaeudeWarnHtml(warnings) {
        const rows=Object.entries(warnings).filter(([,w])=>w&&!w.ack&&w.kind!=='none').sort((a,b)=>b[1].at-a[1].at);
        if(!rows.length)return '';
        let html='<strong>Gebäudeüberwachung</strong>';
        for(const [id,w] of rows){
            const critical=w.kind==='loss'||w.kind==='damage';
            const title=w.kind==='loss'?'Gebäudeverlust festgestellt':w.kind==='damage'?'Meteoritenschaden laut Bericht':'Meteoriteneinschlag – Schaden möglich';
            const detail=w.kind==='loss'?w.name+': '+w.from+' → '+w.to+' · unerwartet verloren: '+w.lost:w.details||'Nachricht bzw. Gebäudeseite prüfen';
            html+='<div style="border-top:1px solid #665;margin-top:5px;padding-top:5px;color:'+(critical?'#ffa3a3':'#ffdc85')+'">'
                +'<strong>'+esc(title)+'</strong><div>'+esc(w.planet+(w.pos?' ('+w.pos+')':''))+' · '+esc(detail)+'</div>'
                +'<button type="button" data-haa-gebaeude-ack="'+esc(id)+'">Bestätigen</button></div>';
        }
        return html;
    }
    function baueHasaGebaeudeWarnungHtml() {
        const owner=ereignisScannerBenutzer();
        return owner?hasaGebaeudeWarnHtml(hasaGebaeudeStand(owner).state.warnings):'';
    }
    function aktualisiereHasaGebaeudeWarnung() {
        const owner=ereignisScannerBenutzer(),node=document.getElementById('haa-gebaeude-warnung');
        if(!owner){if(node){node.hidden=true;node.innerHTML='';}return;}
        const {key,state}=hasaGebaeudeStand(owner),now=Date.now();
        let changed=hasaMeteorWarnungen(state,laden(STORAGE_EREIGNIS_REGISTER,[]),owner,now);
        const alarms=Object.values(state.warnings).filter(w=>w&&!w.ack&&!w.notified&&(w.kind==='damage'||w.kind==='loss'));
        for(const w of alarms){w.notified=true;changed=true;}
        if(changed)speichern(key,state);
        if(node){
            const html=hasaGebaeudeWarnHtml(state.warnings);node.hidden=!html;
            if(node.dataset.inhalt!==html){node.dataset.inhalt=html;node.innerHTML=html;}
        }
        if(alarms.length&&document.body){
            zeigeHasaAlarmBanner('Gebäudeschaden: '+alarms.map(w=>w.planet+(w.name?' – '+w.name:'')).join('; '),true);
            spieleAlarmfolge(1);
        }
    }
    function hasaGebaeudeWarnungBestaetigen(event) {
        if(!event.isTrusted)return;
        const btn=event.target?.closest?.('#haa-gebaeude-warnung button[data-haa-gebaeude-ack]');
        const owner=ereignisScannerBenutzer();if(!btn||!owner)return;
        const {key,state}=hasaGebaeudeStand(owner),id=btn.dataset.haaGebaeudeAck;
        if(!Object.prototype.hasOwnProperty.call(state.warnings,id))return;
        state.warnings[id].ack=true;speichern(key,state);aktualisiereHasaGebaeudeWarnung();
    }
    // HAA_BUILDING_LOSS_END

    function hasaAscensionFreigeschaltet() {
        const owner=ereignisScannerBenutzer();if(!owner)return false;
        return (laden(STORAGE_EREIGNIS_REGISTER,[])||[]).some(e=>String(e.ownerId)===String(owner)&&e.round===HASA_RUNDE&&e.systemEvent&&e.messageId&&/^Aufstiegspfad Enthüllt$/i.test(e.subject||'')&&hasaMotivationStartzeit(e.reportedTimeText)!==null&&hasaMotivationStartzeit(e.reportedTimeText)<=Date.now());
    }
    function hasaEntscheidungsSchutz(meta,messageId) {
        if(!meta.systemEvent)return '';
        if(meta.subject==='Motivationsvideo verfügbar')return 'Motivationsvideo verfügbar';
        if(meta.subject!=='Atommüll wird gelagert')return '';
        // A still visible original decision remains protected, including read messages.
        return 'Atommüll: Entscheidung offen';
    }
    // HAA_ACTIONABLE_END


    // ===== [HASA-13] Motivationsvideos, Nachrichtenschutz und gespeicherte Berichte =====
    // Alpha39: Nur den einzelnen Löschknopf verfügbarer Videos schützen.
    // Sammellöschung, Spam und Abspielen bleiben ausdrückliche Spielentscheidungen.
    const HAA_VIDEO_SCHUTZ = new Map();

    function hasaVideoLoeschLink(link, doc, messageId) {
        try {
            const url=new URL(link.getAttribute('href')||'',doc.location.href);
            const basis=new URL(doc.location.href);
            return url.origin===basis.origin && url.pathname===basis.pathname
                && url.searchParams.get('cmd')==='message' && url.searchParams.get('action')==='delete'
                && url.searchParams.get('message_id')===messageId;
        } catch(_){return false;}
    }

    function stoppeHasaVideoSchutz(doc) {
        const state=HAA_VIDEO_SCHUTZ.get(doc);if(!state)return;
        state.observer.disconnect();
        if(state.checks)state.checks.forEach((disabled,box)=>{box.disabled=disabled;});
        doc.removeEventListener('click',state.guard,true);doc.removeEventListener('auxclick',state.guard,true);
        state.links.forEach(function(mark,link){mark.lock.remove();link.style.display=mark.display;});
        HAA_VIDEO_SCHUTZ.delete(doc);
    }

    function aktualisiereHasaVideoSchutz(doc, state) {
        const links=new Set(),checks=new Set();state.checks=state.checks||new Map();
        doc.querySelectorAll('td a[href]').forEach(function(link){
            if(!ereignisIstSpieltext(link,false))return;
            const meta=ereignisZeilenMeta(link);
            const address=ereignisNachrichtenUrl(link.getAttribute('href'),doc.location.href);
            const row=link.closest('tr');if(!address || !row)return;
            const label=hasaEntscheidungsSchutz(meta,address.messageId);if(!label)return;
            if(meta.subject==='Atommüll wird gelagert')row.querySelectorAll('input[type=checkbox]').forEach(box=>{checks.add(box);if(!state.checks.has(box))state.checks.set(box,box.disabled);box.checked=false;box.disabled=true;});
            const actions=row.cells[3];if(!actions)return;
            actions.querySelectorAll('a[href]').forEach(function(actionLink){
                if(!hasaVideoLoeschLink(actionLink,doc,address.messageId))return;
                links.add(actionLink);
                if(!state.links.has(actionLink)){
                    const lock=doc.createElement('span');lock.className='haa-video-lock'+(meta.subject==='Atommüll wird gelagert'?' haa-abfall-lock':'');lock.textContent='⛔';
                    lock.setAttribute('role','img');lock.setAttribute('aria-label',label+': einzelnes Löschen gesperrt');
                    lock.title=meta.subject==='Motivationsvideo verfügbar'?'Motivationsvideo verfügbar – einzelnes Löschen gesperrt. Die Sammellöschung unten bleibt möglich.':label+' – einzelnes Löschen gesperrt. Die Entscheidung muss in der Spielnachricht getroffen werden. Sammellöschung ist kein Ersatz dafür.';
                    lock.style.cssText='display:inline-block;width:19px;line-height:21px;text-align:center;vertical-align:middle;cursor:help;';
                    state.links.set(actionLink,{lock:lock,display:actionLink.style.display});
                    actionLink.before(lock);actionLink.style.display='none';
                }
            });
        });
        state.checks.forEach((disabled,box)=>{if(!checks.has(box)){box.disabled=disabled;state.checks.delete(box);}});
        state.links.forEach(function(mark,link){if(!links.has(link)){mark.lock.remove();link.style.display=mark.display;state.links.delete(link);}});
    }

    function schuetzeHasaMotivationsvideos(doc) {
        if(!istHasaFuerSitzungAktiv() || !doc?.body)return;
        let state=HAA_VIDEO_SCHUTZ.get(doc);
        if(!state){
            state={links:new Map()};
            state.guard=function(event){
                if(!istHasaFuerSitzungAktiv())return;
                aktualisiereHasaVideoSchutz(doc,state);
                const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
                const link=target?.closest('a[href]');
                if(!link)return;
                if(!state.links.has(link)){
                    try{const u=new URL(link.getAttribute('href'),doc.location.href);const mid=u.searchParams.get('message_id');
                        if(u.origin===new URL(doc.location.href).origin&&u.searchParams.get('cmd')==='message'&&/^delete(?:_?all)?$/.test(u.searchParams.get('action')||'')&&(!/^\d+$/.test(mid||'')||Number(mid)===0)&&hasaOffeneAbfallMeldungen().some(x=>!x.closed)){event.preventDefault();event.stopImmediatePropagation();doc.defaultView.alert('HASA: Offene Atommüllmeldungen zuerst im Spiel bearbeiten. Sammellöschung ist solange gesperrt.');}
                    }catch(_){}return;
                }
                event.preventDefault();event.stopImmediatePropagation();
            };
            state.observer=new MutationObserver(function(records){if(istHasaFuerSitzungAktiv()&&records.some(hasaFremdeDomAenderung))aktualisiereHasaVideoSchutz(doc,state);});
            state.observer.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class']});
            doc.addEventListener('click',state.guard,true);doc.addEventListener('auxclick',state.guard,true);
            HAA_VIDEO_SCHUTZ.set(doc,state);
        }
        aktualisiereHasaVideoSchutz(doc,state);
    }

    function markiereHasaGespeicherteBerichte() {
        const owner = ereignisScannerBenutzer();
        const eligible = new Set();
        const seen = new Set();
        const byMessage = new Map((laden(STORAGE_EREIGNIS_REGISTER, []) || []).filter(function (e) {
            return e.ownerId === owner && e.round === HASA_RUNDE && e.messageId;
        }).map(function (e) { return [e.messageId, e]; }));
        const docs = new Set([document, ...HAA_EREIGNIS_DOKUMENTE.keys()]);
        docs.forEach(function (doc) {
            if (!doc.body) return;
            // Die Einzelberichtseite besitzt einen eigenen breiten Textkörper.
            // Markierungen gehören ausschließlich in die Nachrichtenübersicht.
            if (doc.querySelector('.MessageContainer td.MessageTableCellLeft[width="608"]')) return;
            doc.querySelectorAll('td a[href]').forEach(function (link) {
                const address = ereignisNachrichtenUrl(link.getAttribute('href'), doc.location.href);
                if (!address || link.closest('.MessageTableNavigation')
                    || !ereignisZeilenMeta(link).subject || !ereignisIstSpieltext(link, false)) return;
                const cells = link.closest('tr').cells;
                const img = cells[3] && cells[3].querySelector('img.MessageButtons, img[src*="messages_empty"]');
                if (!img || !/messages_empty/i.test(img.getAttribute('src') || '')) return;
                seen.add(img);
                if (!HAA_GAME_SLOT_TITLES.has(img)) HAA_GAME_SLOT_TITLES.set(img,img.title);
                const e = byMessage.get(address.messageId);
                const confirmed = owner && hasaEventServerBestaetigt(e);
                if (confirmed) {
                    eligible.add(img);
                    let mark = HAA_GAME_MARKS.get(img);
                    if (!mark) {
                        const span = doc.createElement('span'); span.textContent = '✓'; span.className = 'haa-stored-mark';
                        span.setAttribute('role','img'); span.setAttribute('aria-label','In MariaDB gespeichert');
                        span.style.cssText = 'display:inline-block;width:19px;height:21px;line-height:21px;text-align:center;color:#35df69;font-weight:bold;font-size:12px;vertical-align:middle;';
                        mark = { span: span, display: img.style.display, title: HAA_GAME_SLOT_TITLES.get(img) };
                        HAA_GAME_MARKS.set(img,mark); img.before(span); img.style.display='none';
                    }
                    mark.span.title = 'Titel, Zeit und Berichtsort in MariaDB gespeichert' + (hasaEventPayload(e).details ? ' · Berichttext ebenfalls gespeichert' : '');
                } else if (owner) img.title = 'Noch nicht vom Server bestätigt' + (HAA_EVENT_SYNC_ERROR ? ' · Anmeldung/Serververbindung prüfen' : '');
            });
        });
        for (const [img, mark] of HAA_GAME_MARKS) if (!eligible.has(img)) {
            mark.span.remove(); img.style.display=mark.display; img.title=mark.title; HAA_GAME_MARKS.delete(img);
        }
        for (const [img, title] of HAA_GAME_SLOT_TITLES) if (!seen.has(img)) {
            img.title=title; HAA_GAME_SLOT_TITLES.delete(img);
        }
    }


    // ===== [HASA-14] Ressourcenproduktion und laufende Ereignisse =====
    function hasaParseRate(text) {
        const normalized = String(text || '').trim().replace(/['’\s]/g,'').replace(',','.');
        const m = normalized.match(/^([+-]?\d+(?:\.\d+)?)([kKmM])?$/);
        if (!m) return null;
        const number = Number(m[1]) * (m[2] && /k/i.test(m[2]) ? 1000 : m[2] ? 1000000 : 1);
        return Number.isFinite(number) && Math.abs(number)<=1e12 ? number : null;
    }

    function leseHasaProduktion() {
        const nameNode = document.querySelector('.ResPlanetName');
        const selector=document.querySelector('select.PlanetSelectBox');
        const selected=selector&&(selector.selectedOptions?.[0]||selector.options?.[selector.selectedIndex]||selector.querySelector('option[selected]')||selector.querySelector('option'));
        const name=prdrNormalisiereText(nameNode?.textContent||selected?.textContent||'');
        if (!name) return null;
        const positions=[];
        document.querySelectorAll('.TickPlanetEntry[onmouseover]').forEach(function (node) {
            const m = (node.getAttribute('onmouseover') || '').match(/CAPTION\s*,\s*['"](\d+\s*:\s*\d+\s*:\s*\d+)\s*-\s*([^'"]+)['"]/i);
            if (m && prdrNormalisiereText(m[2]) === name) positions.push(ereignisPosition(m[1]));
        });
        const distinct = new Map(positions.filter(Boolean).map(function (p) {return [p.galaxy+':'+p.system+':'+p.orbit,p];}));
        if (distinct.size !== 1) return null;
        const rates={},nodes={},display={};
        const labels={metal:'Eisenerz',mineral:'Minerale',fuel:'Treibstoff',population:'Population',energy:'Energie'};
        for (const key of Object.keys(labels)) {
            const label=Array.from(document.querySelectorAll('.ResName')).find(function (node) {return prdrNormalisiereText(node.textContent)===labels[key];});
            const cell=label && label.closest('td'), table=cell && cell.closest('table');
            const row=cell && cell.parentElement.nextElementSibling;
            const data=row && row.cells && row.cells[cell.cellIndex];
            const mount=data && data.querySelector('.ResMountWarn,.ResMountNorm,.ResMountSafe,.ResMountCritical');
            if (!table || !mount) {if(['metal','mineral','fuel'].includes(key))return null;continue;}
            display[key]=prdrNormalisiereText(mount.textContent);
            if (['metal','mineral','fuel'].includes(key)) {
                const m=mount.textContent.match(/\(([^()]+)\/h\)/i);rates[key]=m?hasaParseRate(m[1]):null;
                if (rates[key]===null)return null;nodes[key]=mount;
            }
        }
        return {name:name,position:Array.from(distinct.values())[0],rates:rates,nodes:nodes,display:display};
    }

    // Erinnerungen aus gespeicherten Systemmeldungen; niemals ein Video selbst starten.
    function hasaOffeneVideoMeldungen(now) {
        now=Number.isFinite(now)?now:Date.now();
        const owner=ereignisScannerBenutzer();if(!owner)return [];
        const groups=new Map(),seen=new Set(),events=[];
        for(const e of (laden(STORAGE_EREIGNIS_REGISTER,[])||[])){
            if(!e || String(e.ownerId)!==owner || e.round!==HASA_RUNDE || !e.messageId || !e.systemEvent
                || !['Motivationsvideo verfügbar','Motivationsvideo abgespielt','Motivationsvideo verschlampt','Motivationsvideo verliert Wirkung'].includes(e.subject)
                || seen.has(e.messageId))continue;
            seen.add(e.messageId);
            const at=hasaMotivationStartzeit(e.reportedTimeText);
            if(at!==null && at>now)continue;
            const p=e.position;
            const valid=p && Number.isInteger(p.galaxy) && p.galaxy>=1 && p.galaxy<=255
                && Number.isInteger(p.system) && p.system>=0 && p.system<=99999
                && Number.isInteger(p.orbit) && p.orbit>=1 && p.orbit<=255;
            if(e.subject!=='Motivationsvideo verfügbar' && (at===null || !valid))continue;
            events.push({e:e,at:at,key:valid?p.galaxy+':'+p.system+':'+p.orbit:'unknown:'+e.messageId});
        }
        events.sort(function(a,b){return (a.at??Infinity)-(b.at??Infinity)
            || (a.e.subject==='Motivationsvideo verfügbar'?0:1)-(b.e.subject==='Motivationsvideo verfügbar'?0:1);});
        for(const item of events){
            let group=groups.get(item.key);
            if(item.e.subject==='Motivationsvideo verfügbar'){
                if(!group){group={key:item.key,name:item.e.planetName||'Planet unbekannt',pending:[],uncertain:false};groups.set(item.key,group);}
                group.pending.push(item);
            }else if(item.e.subject==='Motivationsvideo verliert Wirkung'){
                if(group){
                    const eligible=group.pending.filter(function(offer){return offer.at!==null && offer.at<=item.at-3600000;});
                    if(eligible.length===1){group.pending=group.pending.filter(function(offer){return offer!==eligible[0];});if(!group.pending.length)groups.delete(item.key);}
                }
            }else if(group && group.pending.length){
                // Bei mehreren Videos ist die konkrete Zuordnung und Frist unklar.
                if(group.pending.length>1)group.uncertain=true;
                group.pending.shift();
                if(!group.pending.length)groups.delete(item.key);
            }
        }
        return Array.from(groups.values());
    }

    function baueHasaVideoErinnerungHtml(now) {
        now=Number.isFinite(now)?now:Date.now();
        const groups=hasaOffeneVideoMeldungen(now);
        const owner=ereignisScannerBenutzer();
        let html='';
        for(const [key,state] of Object.entries(laden(STORAGE_PRODUCTION_TRACKER,{})||{})){
            if(!owner || !key.startsWith(HASA_RUNDE+':'+owner+':') || !hasaMotivationAktiv(state))continue;
            const minutes=Math.max(1,Math.ceil((state.motivation.endsAt-now)/60000));
            const end=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(state.motivation.endsAt));
            html+='<div data-haa-video-live style="color:#00ff55;font-weight:bold;">▶ Motivationsvideo läuft · '+esc(key.split(':').slice(2).join(':'))+' · noch '+minutes+' Min. · bis '+esc(end)+' Uhr (Spielzeit)</div>';
        }
        if(!groups.length)return html;
        html+='<strong>▶ Erinnerung: Motivationsvideo verfügbar</strong>';
        for(const group of groups){
            const first=group.pending[0],unknown=first.at===null || group.key.startsWith('unknown:');
            let text='';
            if(unknown || group.uncertain)text='Zeit oder Zuordnung unklar – ursprüngliche Meldung im Spiel prüfen';
            else{
                // 14 Tage sind Kurts Spielangabe, kein automatisch bewiesenes Ende.
                const end=first.at+14*86400000,left=end-now;
                const date=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(end));
                if(left<=0)text='14-Tage-Frist erreicht – Status im Spiel prüfen';
                else{
                    const minutes=Math.max(1,Math.ceil(left/60000)),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
                    text=(left<=86400000?'⚠ Baldiger Ablauf: ':'')+'noch '+(days?days+' T. ':'')+hours+' Std. '+minutes%60+' Min. · voraussichtlich bis '+date;
                }
            }
            html+='<div style="margin-top:3px;color:'+(first.at!==null && !group.uncertain && first.at+14*86400000-now<=86400000?'#ff8585':'#ffdc85')+';">'
                +esc(group.name)+(group.key.startsWith('unknown:')?'':' ('+esc(group.key)+')')
                +' · '+group.pending.length+' offen gemeldet · '+esc(text)+'</div>';
        }
        return html+'<div style="margin-top:3px;"><a href="' + esc(HASA_GAME_MESSAGES_URL) + '" style="color:#9dcbff;">Nachrichten im Spiel öffnen</a>'
            +' · Zum Abspielen die ursprüngliche Meldung öffnen.</div>';
    }

    function aktualisiereHasaVideoErinnerung() {
        const node=document.getElementById('haa-video-erinnerung');if(!node)return;
        const html=baueHasaVideoErinnerungHtml();
        node.hidden=!html;
        if(node.dataset.inhalt!==html){node.dataset.inhalt=html;node.innerHTML=html;}
    }

    function hasaProductionKey(owner,position) { return HASA_RUNDE+':'+owner+':'+position.galaxy+':'+position.system+':'+position.orbit; }

    function hasaMotivationStartzeit(roh) {
        const match=String(roh||'').match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
        if(!match || Number(match[3])<2020 || Number(match[3])>2100)return null;
        const utc=Date.UTC(+match[3],+match[2]-1,+match[1],+match[4],+match[5],+match[6]);
        // Spielzeit Europe/Berlin: von Kurt am 18.10.2026 mit Start
        // 12:01:55 und Ende 13:01:55 bestätigt. Nicht die Rechnerzeitzone verwenden.
        const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
        const expected=match[3]+match[2]+match[1]+match[4]+match[5]+match[6];
        const candidates=[utc-3600000,utc-7200000].filter(function(candidate){
            const parts={};formatter.formatToParts(new Date(candidate)).forEach(function(p){parts[p.type]=p.value;});
            return parts.year+parts.month+parts.day+parts.hour+parts.minute+parts.second===expected;
        });
        // Ungültige Daten sowie doppelte/nicht existente Zeit bei Zeitumstellung ablehnen.
        return candidates.length===1 ? candidates[0] : null;
    }

    function hasaMotivationAktiv(state) {
        const video=state && state.motivation,now=Date.now();
        return !!video && Number.isFinite(video.startedAt) && Number.isFinite(video.endsAt)
            && video.endsAt===video.startedAt+3600000 && video.startedAt<=now && now<video.endsAt
            && !(Number.isFinite(state.motivationEndedAt) && state.motivationEndedAt>=video.startedAt && state.motivationEndedAt<=now);
    }

    function hasaWaterSubjects() {
        return ['Wassereinbruch in Metallmine','Wassereinbruch in Mineralmine','Wassereinbruch repariert','Wassereinbruch in Metallmine repariert','Wassereinbruch in Mineralmine repariert'];
    }

    function hasaWaterStates(events, now) {
        const states={},seen=new Set();
        events.filter(function(e){return hasaWaterSubjects().includes(e.subject);}).slice().sort(function(a,b){
            return String(hasaAsfiZeitKey(a.reportedTimeText)||'').localeCompare(String(hasaAsfiZeitKey(b.reportedTimeText)||'')) || String(a.messageId||a.id).localeCompare(String(b.messageId||b.id),undefined,{numeric:true});
        }).forEach(function(e){
            const identity=e.messageId||e.id;if(seen.has(identity))return;seen.add(identity);
            const at=hasaMotivationStartzeit(e.reportedTimeText);
            if(!e.position || at===null || at>now)return;
            const key=e.position.galaxy+':'+e.position.system+':'+e.position.orbit;
            const repair=e.subject.includes('repariert');let mine=null;
            if(e.subject.includes('Metallmine'))mine='metal';else if(e.subject.includes('Mineralmine'))mine='mineral';
            if(!mine){
                const text=(e.observations||[]).filter(function(o){return o.kind==='report';}).map(function(o){return o.rawText||'';}).join(' ');
                const metal=/\bMetallmine\b/i.test(text),mineral=/\bMineralmine\b/i.test(text);
                if(metal!==mineral)mine=metal?'metal':'mineral';
            }
            if(repair && !mine){const open=Object.keys(states[key]||{}).filter(function(m){return states[key][m].active;});if(open.length===1)mine=open[0];}
            if(mine){states[key]=states[key]||{};states[key][mine]={active:!repair,event:e};}
        });
        return states;
    }

    function aktualisiereHasaWassereinbrueche(extra) {
        const owner=ereignisScannerBenutzer();if(!owner)return;
        let events=(laden(STORAGE_EREIGNIS_REGISTER,[])||[]).filter(function(e){return String(e.ownerId)===String(owner) && e.round===HASA_RUNDE && e.systemEvent && e.messageId && hasaWaterSubjects().includes(e.subject);});
        if(extra && String(extra.ownerId)===String(owner) && (extra.round===undefined || extra.round===HASA_RUNDE) && extra.systemEvent && extra.messageId){
            events=events.filter(function(e){return e.messageId!==extra.messageId;});events.push(extra);
        }
        const states=hasaWaterStates(events,Date.now()),all=laden(STORAGE_PRODUCTION_TRACKER,{})||{};let changed=false;
        Object.entries(states).forEach(function(entry){
            const position=entry[0],mines=entry[1],key=HASA_RUNDE+':'+owner+':'+position;
            const state=all[key]||{baseline:{},active:{},eventOrder:{},eventIds:{},lastSampleAt:null};
            state.positive=state.positive||{};state.negative=state.negative||{};state.waterIngress=state.waterIngress||{};state.active=state.active||{};state.eventOrder=state.eventOrder||{};
            Object.entries(mines).forEach(function(pair){
                const resource=pair[0],result=pair[1],order=hasaAsfiZeitKey(result.event.reportedTimeText);
                if(state.eventOrder[resource+':waterIngress'] && order<state.eventOrder[resource+':waterIngress'])return;
                if(state.waterIngress[resource]===result.active && state.eventOrder[resource+':waterIngress']===order)return;
                state.waterIngress[resource]=result.active;state.eventOrder[resource+':waterIngress']=order;
                state.active[resource]=!!state.positive[resource] || !!state.negative[resource] || result.active;
                if(!state.active[resource]){state.resetBaseline=state.resetBaseline||{};state.resetBaseline[resource]=true;}
                changed=true;
            });
            all[key]=state;
        });
        if(changed){speichern(STORAGE_PRODUCTION_TRACKER,all);maleHasaProduktion();}
    }

    function hasaProductionEvent(e) {
        if (!e.position || !e.systemEvent || !e.subject || !e.messageId) return;
        if(e.round!==undefined && e.round!==HASA_RUNDE)return;
        if(String(e.ownerId)!==String(ereignisScannerBenutzer()))return;
        const subject=e.subject;
        if(hasaWaterSubjects().includes(subject)){aktualisiereHasaWassereinbrueche(e);return;}
        if(subject==='Motivationsvideo verliert Wirkung'){
            const endedAt=hasaMotivationStartzeit(e.reportedTimeText);if(endedAt===null || endedAt>Date.now())return;
            const key=hasaProductionKey(e.ownerId,e.position),all=laden(STORAGE_PRODUCTION_TRACKER,{})||{};
            const state=all[key]||{baseline:{},active:{},eventOrder:{},eventIds:{},lastSampleAt:null};
            state.motivationEndedAt=Math.max(state.motivationEndedAt||0,endedAt);all[key]=state;speichern(STORAGE_PRODUCTION_TRACKER,all);maleHasaProduktion();return;
        }
        if(subject==='Motivationsvideo abgespielt'){
            const startedAt=hasaMotivationStartzeit(e.reportedTimeText);
            if(startedAt===null || startedAt>Date.now())return;
            const key=hasaProductionKey(e.ownerId,e.position),all=laden(STORAGE_PRODUCTION_TRACKER,{})||{};
            const state=all[key]||{baseline:{},active:{},eventOrder:{},eventIds:{},lastSampleAt:null};
            if(!state.motivation || startedAt>state.motivation.startedAt){
                state.motivation={id:e.id,messageId:e.messageId,startedAt:startedAt,endsAt:startedAt+3600000,timeZone:'Europe/Berlin'};
                all[key]=state;speichern(STORAGE_PRODUCTION_TRACKER,all);
            }
            maleHasaProduktion();return;
        }
        let resource=null,start=false,end=false,negative=false,flood=false;
        if(subject==='Reiche Metallvorkommen entdeckt'){resource='metal';start=true;}
        if(subject==='Reiche Mineralvorkommen entdeckt'){resource='mineral';start=true;}
        if(subject==='Unterirdischer Treibstoffsee entdeckt'){resource='fuel';start=true;}
        if (/(?:Metallvorkommen|Mineralvorkommen|Treibstoffsee|Treibstoffvorkommen).*(?:erschöpft|versiegt|beendet|vorbei|normalisiert)/i.test(subject)) {
            resource=/Metall/i.test(subject)?'metal':/Mineral/i.test(subject)?'mineral':'fuel';end=true;
        }
        // Negative Wirkung nur aus ausdrücklich genannter Produktion ableiten,
        // nicht aus geringeren Messwerten, Kosten oder einem Ereignistitel raten.
        const reports=(e.observations||[]).filter(function(o){return o.kind==='report';});
        const effectText=subject+' '+reports.map(function(o){return o.rawText||'';}).join(' ');
        const decrease=effectText.match(/(?:Eisenerz|Metall|Mineral|Treibstoff)(?:produktion|förderung)\s+(?:ist\s+|wird\s+|wurde\s+)?(?:um\s+\d+(?:[,.]\d+)?\s*%\s+)?(?:verringert|gesenkt|reduziert)/i);
        const recovered=effectText.match(/(?:Eisenerz|Metall|Mineral|Treibstoff)(?:produktion|förderung)\s+(?:ist\s+|wird\s+)?(?:wieder\s+)?normal(?:isiert)?/i);
        if(!resource && (decrease||recovered)){
            const effect=(decrease||recovered)[0];
            resource=/Mineral/i.test(effect)?'mineral':/Treibstoff/i.test(effect)?'fuel':'metal';
            start=!!decrease;negative=true;end=!!recovered;
        }
        if(!resource)return;
        const key=hasaProductionKey(e.ownerId,e.position),all=laden(STORAGE_PRODUCTION_TRACKER,{})||{};
        const state=all[key]||{baseline:{},active:{},eventOrder:{},eventIds:{},lastSampleAt:null};
        state.negative=state.negative||{};
        state.positive=state.positive||{};
        state.waterIngress=state.waterIngress||{};
        if(state.positive[resource]===undefined)state.positive[resource]=!!state.active[resource] && !state.negative[resource];
        const direction=flood?'waterIngress':negative?'negative':'positive';
        const effectId=e.id+':'+resource+':'+direction+':'+(end?'end':'start');
        if(state.eventIds[effectId])return;
        const order=hasaAsfiZeitKey(e.reportedTimeText);
        state.eventIds[effectId]=true;
        const orderKey=resource+':'+direction;
        const previousOrder=state.eventOrder[orderKey] || (!negative && state.eventOrder[resource]);
        if(!order || !previousOrder || order>=previousOrder) {
            state[direction][resource]=start;
            state.active[resource]=!!state.positive[resource] || !!state.negative[resource] || !!state.waterIngress[resource];
            if(end && !state.active[resource]){state.resetBaseline=state.resetBaseline||{};state.resetBaseline[resource]=true;}
            if(order)state.eventOrder[orderKey]=order;
        }
        state.updatedAt=new Date().toISOString();all[key]=state;speichern(STORAGE_PRODUCTION_TRACKER,all);
        maleHasaProduktion();
    }

    function erfasseHasaProduktion(force) {
        const owner=ereignisScannerBenutzer(),snapshot=owner && leseHasaProduktion();
        if(!snapshot)return;
        const key=hasaProductionKey(owner,snapshot.position),all=laden(STORAGE_PRODUCTION_TRACKER,{})||{};
        const state=all[key]||{baseline:{},active:{},eventOrder:{},eventIds:{},lastSampleAt:null};
        if(!force && state.lastSampleAt && Date.now()-Date.parse(state.lastSampleAt)<15*60*1000){maleHasaProduktion();return;}
        for(const resource of ['metal','mineral','fuel']) {
            if(state.resetBaseline && state.resetBaseline[resource] && !hasaMotivationAktiv(state)){state.baseline[resource]=snapshot.rates[resource];delete state.resetBaseline[resource];}
            else if(state.baseline[resource]===undefined && !state.active[resource] && !hasaMotivationAktiv(state))state.baseline[resource]=snapshot.rates[resource];
        }
        const at=new Date().toISOString(),id=key+':'+at;
        const baseline={metal:state.baseline.metal??null,mineral:state.baseline.mineral??null,fuel:state.baseline.fuel??null};
        const payload={round:HASA_RUNDE,expected_user_id:Number(owner),sample_id:id,position:snapshot.position,planet_name:snapshot.name,sampled_at:at,rates:snapshot.rates,baseline:baseline,display:snapshot.display};
        const samples=laden(STORAGE_PRODUCTION_SAMPLES,[])||[];samples.push({id:id,ownerId:owner,payload:payload});speichern(STORAGE_PRODUCTION_SAMPLES,samples);
        state.lastSampleAt=at;state.updatedAt=at;all[key]=state;speichern(STORAGE_PRODUCTION_TRACKER,all);
        maleHasaProduktion();planeHasaEventSync();
    }

    function maleHasaProduktion() {
        clearTimeout(HAA_MOTIVATION_END_TIMER);HAA_MOTIVATION_END_TIMER=null;
        const owner=ereignisScannerBenutzer(),snapshot=owner && leseHasaProduktion();
        if(!snapshot){HAA_RATE_MARKS.forEach(function(span){span.style.outline='';span.style.outlineOffset='';span.style.color='';span.style.fontWeight='';span.title='';});return;}
        const state=(laden(STORAGE_PRODUCTION_TRACKER,{})||{})[hasaProductionKey(owner,snapshot.position)]||{baseline:{},active:{}};
        const motivation=hasaMotivationAktiv(state);
        if(motivation)HAA_MOTIVATION_END_TIMER=setTimeout(maleHasaProduktion,Math.max(1,state.motivation.endsAt-Date.now()+20));
        for(const key of ['metal','mineral','fuel']) {
            const node=snapshot.nodes[key];let span=node.querySelector('[data-haa-rate]');
            if(!span){const text=Array.from(node.childNodes).find(function(n){return n.nodeType===3 && /\/h\)/.test(n.textContent);});
                if(!text)continue;span=node.ownerDocument.createElement('span');span.dataset.haaRate=key;span.textContent=text.textContent;text.replaceWith(span);HAA_RATE_MARKS.add(span);}
            const current=snapshot.rates[key],base=state.baseline[key];
            const known=typeof base==='number' && Number.isFinite(base),difference=known?current-base:null;
            const pct=known && base!==0 ? difference/Math.abs(base)*100 : null;
            const negative=!!(state.active[key] && ((state.negative && state.negative[key]) || (state.waterIngress && state.waterIngress[key])));
            const positive=!!state.active[key] && !negative;
            span.style.outline='';span.style.outlineOffset='';
            span.style.whiteSpace='nowrap';
            span.style.color=motivation?'#00ff55':negative?'#ff6666':positive?'#7cff7c':'#aaa';
            span.style.fontWeight=motivation?'900':positive||negative?'bold':'';
            span.title='Aktuell: '+current.toLocaleString('de-DE')+'/h · '
                +(known?'Grundwert: '+base.toLocaleString('de-DE')+'/h':'Grundwert noch unbekannt')
                +(pct!==null?' · '+(pct>0?'+':'')+pct.toLocaleString('de-DE',{maximumFractionDigits:1})+' %':'')
                +(negative?' · Produktionssenkung gemeldet':positive?' · Produktionssteigerung gemeldet':motivation?'':' · Keine erkannte laufende Produktionswirkung')
                +(motivation?' · Motivationsvideo aktiv · Ende '+new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(state.motivation.endsAt))+' Spielzeit (Europe/Berlin)':'')
                +' · Prozentwert ist ein Messvergleich, keine bestätigte Ereignisstärke';
        }
        for(const node of HAA_RATE_MARKS)if(!node.isConnected)HAA_RATE_MARKS.delete(node);
        aktualisiereHasaVideoErinnerung();
        aktualisiereHasaAbfallWarnung();
    }

    function installiereHasaLiveDaten() {
        if(HAA_EVENT_SYNC_RETRY)return;
        erfasseHasaProduktion(false);planeHasaEventSync();markiereHasaGespeicherteBerichte();
        HAA_EVENT_SYNC_RETRY=setInterval(function(){planeHasaEventSync();markiereHasaGespeicherteBerichte();maleHasaProduktion();},30000);
        HAA_PRODUCTION_TIMER=setInterval(function(){erfasseHasaProduktion(false);},15*60*1000);
    }

    function stoppeHasaLiveDaten() {
        clearTimeout(HAA_EVENT_SYNC_TIMER);HAA_EVENT_SYNC_TIMER=null;
        clearInterval(HAA_EVENT_SYNC_RETRY);HAA_EVENT_SYNC_RETRY=null;
        clearInterval(HAA_PRODUCTION_TIMER);HAA_PRODUCTION_TIMER=null;
        clearTimeout(HAA_MOTIVATION_END_TIMER);HAA_MOTIVATION_END_TIMER=null;
        HAA_GAME_MARKS.forEach(function(mark,img){mark.span.remove();img.style.display=mark.display;img.title=mark.title;});HAA_GAME_MARKS.clear();
        HAA_GAME_SLOT_TITLES.forEach(function(title,img){img.title=title;});HAA_GAME_SLOT_TITLES.clear();
        HAA_RATE_MARKS.forEach(function(span){if(span.parentNode)span.replaceWith(span.ownerDocument.createTextNode(span.textContent));});HAA_RATE_MARKS.clear();
    }



    // ===== [HASA-15] Prospektionsberichte (PRDR) =====
    function parsePrdrBericht(doc, berichtUrl) {
        if (!doc || !doc.body) return null;
        const seitenText = prdrNormalisiereText(doc.body.textContent);
        if (!/Planet Prospektiert!/i.test(seitenText)
                || !/Prospektierungssonde/i.test(seitenText)
                || !/Eingesetzte Schiffe/i.test(seitenText)) return null;

        const zeitFund = seitenText.match(/\b(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2}:\d{2})\b/);
        const quellFund = seitenText.match(/vom Planeten\s+(.+?)\s*\((\d+\s*:\s*\d+\s*:\s*\d+)\)\s+abgeschickte/i);
        const zielFund = seitenText.match(/Zielplaneten\s+(.+?)\s*\((\d+\s*:\s*\d+\s*:\s*\d+)\)/i)
            || seitenText.match(/Sonde prospektierte\s+(.+?)\s*\((\d+\s*:\s*\d+\s*:\s*\d+)\)/i);
        const typLink = doc.querySelector('a[href*="planet_type="]');
        let planetTypCode = null;
        if (typLink) {
            try {
                planetTypCode = new URL(typLink.href, berichtUrl).searchParams.get('planet_type');
            } catch (_) {
            }
        }
        const typText = typLink ? prdrNormalisiereText(typLink.textContent) : '';
        const typNameFund = typText.match(/^(.*?)\s*\(([A-Z0-9_]+)\)$/i);
        if (!planetTypCode && typNameFund) planetTypCode = typNameFund[2];

        const merkmale = {};
        Array.from(doc.querySelectorAll('tr')).forEach(function (zeile) {
            const zellen = Array.from(zeile.querySelectorAll('td'));
            if (zellen.length < 2) return;
            const bezeichnung = prdrNormalisiereText(zellen[0].textContent);
            const wertText = prdrNormalisiereText(zellen[zellen.length - 1].textContent);
            const wertFund = wertText.match(/^([\d.]+)\s*%$/);
            if (!bezeichnung || !wertFund) return;
            const wert = Number(wertFund[1].replace(/\./g, ''));
            if (Number.isFinite(wert)) merkmale[bezeichnung] = wert;
        });

        let sonden = null;
        let sondenCode = null;
        let sondenName = null;
        Array.from(doc.querySelectorAll('tr')).some(function (zeile) {
            const zellen = Array.from(zeile.querySelectorAll('td'));
            if (zellen.length < 2) return false;
            const code = prdrNormalisiereText(zellen[0].textContent);
            const name = zellen.length >= 3 ? prdrNormalisiereText(zellen[1].textContent) : '';
            if (!/sonde/i.test(name) && !/^PRDR$/i.test(code)) return false;
            const fund = prdrNormalisiereText(zellen[zellen.length - 1].textContent).match(/\d+/);
            if (fund) sonden = Number(fund[0]);
            sondenCode = code || null;
            sondenName = name || null;
            return true;
        });

        const quellKoordinate = quellFund ? prdrKoordinateAusText(quellFund[2]) : null;
        const zielKoordinate = zielFund ? prdrKoordinateAusText(zielFund[2]) : null;
        const messageId = prdrMessageIdAusUrl(berichtUrl);
        const fingerprintBasis = [
            zeitFund ? zeitFund[1] + ' ' + zeitFund[2] : '',
            quellKoordinate || '', zielKoordinate || '', planetTypCode || '',
            String(sonden || ''), JSON.stringify(merkmale)
        ].join('|');
        const fingerprint = prdrHash(fingerprintBasis);

        return {
            round: HASA_RUNDE,
            id: messageId ? 'message:' + messageId : 'fingerprint:' + fingerprint,
            messageId: messageId,
            fingerprint: fingerprint,
            reportUrl: String(berichtUrl || ''),
            reportDate: zeitFund ? zeitFund[1] : null,
            reportTime: zeitFund ? zeitFund[2] : null,
            sourcePlanet: {
                name: quellFund ? prdrNormalisiereText(quellFund[1]) : null,
                coordinate: quellKoordinate
            },
            targetPlanet: {
                name: zielFund ? prdrNormalisiereText(zielFund[1]) : null,
                coordinate: zielKoordinate
            },
            planetType: {
                name: typNameFund ? prdrNormalisiereText(typNameFund[1]) : (typText || null),
                code: planetTypCode ? String(planetTypCode).toUpperCase() : null
            },
            probes: sonden,
            probeType: { code: sondenCode, name: sondenName },
            measurements: merkmale,
            capturedAt: new Date().toISOString(),
            source: 'horizon_prdr_report',
            visibility: 'private'
        };
    }

    function speicherePrdrBericht(bericht) {
        const bisher = laden(STORAGE_PRDR_BERICHTE, []);
        const berichte = Array.isArray(bisher) ? bisher.slice() : [];
        const vorhanden = berichte.some(function (eintrag) {
            return eintrag && (eintrag.id === bericht.id || eintrag.fingerprint === bericht.fingerprint);
        });
        if (vorhanden) return false;
        berichte.push(bericht);
        speichern(STORAGE_PRDR_BERICHTE, berichte);
        aktualisierePrdrSymboleInGalaxie();
        HAA_PRDR_STATUS = {
            ok: true,
            text: 'Sondenbericht gespeichert: '
                + (bericht.targetPlanet.name || bericht.targetPlanet.coordinate || 'unbekannt')
                + ' · ' + (bericht.probes || '?') + ' Sonden',
            at: Date.now()
        };
        console.info('HASA Sondenbericht gespeichert:', bericht);
        return true;
    }

    function istPrdrBerichtBereitsGespeichert(url) {
        const messageId = prdrMessageIdAusUrl(url);
        if (!messageId) return false;
        const bisher = laden(STORAGE_PRDR_BERICHTE, []);
        return Array.isArray(bisher) && bisher.some(function (eintrag) {
            return eintrag && (eintrag.messageId === messageId || eintrag.id === 'message:' + messageId);
        });
    }

    async function ladeUndSpeicherePrdrBericht(url) {
        let berichtUrl;
        try {
            berichtUrl = new URL(url, window.location.href).href;
        } catch (_) {
            return;
        }
        if (istPrdrBerichtBereitsGespeichert(berichtUrl)) return;
        const jetzt = Date.now();
        const zuletzt = HAA_PRDR_URL_ZULETZT.get(berichtUrl) || 0;
        if (HAA_PRDR_ABRUF_LAEUFT.has(berichtUrl) || jetzt - zuletzt < 15000) return;
        HAA_PRDR_ABRUF_LAEUFT.add(berichtUrl);
        HAA_PRDR_URL_ZULETZT.set(berichtUrl, jetzt);
        try {
            const antwort = await fetch(berichtUrl, {
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Accept': 'text/html' }
            });
            if (!antwort.ok) throw new Error('HTTP ' + antwort.status);
            const html = await antwort.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const bericht = parsePrdrBericht(doc, antwort.url || berichtUrl);
            if (!bericht) throw new Error('Die verlinkte Seite enthält keinen lesbaren Sondenbericht.');
            if (speicherePrdrBericht(bericht)) baueBox();
        } catch (fehler) {
            HAA_PRDR_STATUS = {
                ok: false,
                text: 'Sondenbericht konnte nicht gelesen werden: '
                    + (fehler && fehler.message ? fehler.message : 'unbekannter Fehler'),
                at: Date.now()
            };
            console.warn('HASA Sondenbericht-Abruf fehlgeschlagen:', fehler);
        } finally {
            HAA_PRDR_ABRUF_LAEUFT.delete(berichtUrl);
        }
    }

    function findePrdrBerichtLinks() {
        const gefunden = new Set();
        Array.from(document.querySelectorAll('a[href]')).forEach(function (link) {
            const href = link.getAttribute('href') || '';
            if (!/cmd=message/i.test(href)) return;
            if (/[?&]action=/i.test(href) && !/[?&]action=view(?:&|$)/i.test(href)) return;
            let kandidat = link;
            let passend = /Planet Prospektiert!/i.test(prdrNormalisiereText(link.textContent));
            for (let tiefe = 0; !passend && kandidat && tiefe < 5; tiefe++) {
                kandidat = kandidat.parentElement;
                if (!kandidat) break;
                const umgebung = prdrNormalisiereText(kandidat.textContent);
                if (umgebung.length <= 700 && /Planet Prospektiert!/i.test(umgebung)) passend = true;
            }
            if (passend) {
                try {
                    gefunden.add(new URL(href, window.location.href).href);
                } catch (_) {
                }
            }
        });
        return Array.from(gefunden);
    }

    function pruefeAufNeuePrdrBerichte() {
        if (!istHasaFuerSitzungAktiv()) return;
        aktualisierePrdrSymboleInGalaxie();
        findePrdrBerichtLinks().forEach(ladeUndSpeicherePrdrBericht);
        verarbeitePrdrUebertragung();
    }

    function planePrdrPruefung() {
        if (!istHasaFuerSitzungAktiv()) return;
        clearTimeout(HAA_PRDR_SCAN_GEPLANT);
        HAA_PRDR_SCAN_GEPLANT = setTimeout(function(){planeHasaHintergrundarbeit('sonden-scan',pruefeAufNeuePrdrBerichte);}, 120);
    }

    function installierePrdrSofortwaechter() {
        if (HAA_PRDR_BEOBACHTER) return;
        HAA_PRDR_BEOBACHTER = new MutationObserver(function(records) { if(records.some(hasaFremdeDomAenderung))planePrdrPruefung(); });
        HAA_PRDR_BEOBACHTER.observe(document.body, { childList: true, subtree: true });
        HAA_PRDR_SCAN_TIMER = setInterval(function(){planeHasaHintergrundarbeit('sonden-scan',pruefeAufNeuePrdrBerichte);}, 30000);
        pruefeAufNeuePrdrBerichte();
    }

    function istPrdrUebertragungAktiv() {
        return HASA_RUNDE_SERVERUEBERTRAGUNG_AKTIV
            && istHasaFuerSitzungAktiv()
            && hasaServerSchreibbereit();
    }

    function prdrObservedAtIso(bericht) {
        const datum = String(bericht.reportDate || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        const zeit = String(bericht.reportTime || '').match(/^(\d{2}):(\d{2}):(\d{2})$/);
        if (!datum || !zeit) return bericht.capturedAt || new Date().toISOString();
        return new Date(
            Number(datum[3]), Number(datum[2]) - 1, Number(datum[1]),
            Number(zeit[1]), Number(zeit[2]), Number(zeit[3])
        ).toISOString();
    }

    function prdrZielteile(bericht) {
        const koordinate = bericht && bericht.targetPlanet
            ? String(bericht.targetPlanet.coordinate || '') : '';
        const fund = koordinate.match(/^(\d+):(\d+):(\d+)$/);
        if (!fund) throw new Error('Zielkoordinate des Sondenberichts fehlt.');
        return { galaxy: Number(fund[1]), system: Number(fund[2]), orbit: Number(fund[3]) };
    }

    function prdrServerPayload(bericht) {
        const ziel = prdrZielteile(bericht);
        return {
            round: HASA_RUNDE,
            report_key: bericht.id || ('fingerprint:' + bericht.fingerprint),
            message_id: bericht.messageId || null,
            fingerprint: bericht.fingerprint,
            observed_at: prdrObservedAtIso(bericht),
            observer: HAA_SERVER_AUTH.playerName || null,
            visibility: bericht.visibility || 'private',
            source: bericht.sourcePlanet || { name: null, coordinate: null },
            target: {
                galaxy: ziel.galaxy,
                system: ziel.system,
                orbit: ziel.orbit,
                name: bericht.targetPlanet ? bericht.targetPlanet.name : null
            },
            planet_type: bericht.planetType || { name: null, code: null },
            probe_type: bericht.probeType || { name: 'Prospektierungssonde', code: 'PRDR' },
            probe_count: Number.isFinite(Number(bericht.probes)) ? Number(bericht.probes) : null,
            measurements: bericht.measurements || {}
        };
    }

    function prdrServerRequest(payload, apiSchluessel, csrf) {
        return hasaJsonRequest({
            method: 'POST',
            url: HASA_PRDR_API_URL,
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json; charset=UTF-8',
                'X-HASA-Key': apiSchluessel,
                'X-HASA-CSRF': csrf
            },
            data: JSON.stringify(payload)
        });
    }

    async function verarbeitePrdrUebertragung() {
        if (HAA_PRDR_SENDET || !HASA_RUNDE_SERVERUEBERTRAGUNG_AKTIV
                || !istHasaFuerSitzungAktiv()) return;
        await aktualisiereHasaServerAnmeldung(false);
        if (!istPrdrUebertragungAktiv()) return;
        const apiSchluessel = galascannerApiSchluessel(false);
        if (!apiSchluessel) {
            return;
        }

        const gespeichert = laden(STORAGE_PRDR_BERICHTE, []);
        if (!Array.isArray(gespeichert)) return;
        const berichte = gespeichert.slice();
        const offen = berichte.filter(function (bericht) { return bericht && !bericht.serverUploadedAt; });
        if (offen.length === 0) return;

        HAA_PRDR_SENDET = true;
        let uebertragen = 0;
        try {
            for (const bericht of offen) {
                const antwort = await prdrServerRequest(
                    prdrServerPayload(bericht), apiSchluessel, HAA_SERVER_AUTH.csrf
                );
                const index = berichte.findIndex(function (eintrag) { return eintrag && eintrag.id === bericht.id; });
                if (index >= 0) {
                    berichte[index] = Object.assign({}, berichte[index], {
                        serverUploadedAt: new Date().toISOString(),
                        serverReportId: antwort && antwort.stored ? antwort.stored.report_id : null,
                        serverError: null
                    });
                    speichern(STORAGE_PRDR_BERICHTE, berichte);
                }
                uebertragen += 1;
            }
            HAA_PRDR_STATUS = {
                ok: true,
                text: uebertragen + ' Sondenbericht' + (uebertragen === 1 ? '' : 'e') + ' übertragen.',
                at: Date.now()
            };
        } catch (fehler) {
            behandleHasaServerAuthFehler(fehler);
            HAA_PRDR_STATUS = {
                ok: false,
                text: 'Sonden-Übertragung fehlgeschlagen: '
                    + (fehler && fehler.message ? fehler.message : 'unbekannter Fehler'),
                at: Date.now()
            };
            console.warn('HASA Sonden-Übertragung fehlgeschlagen:', fehler);
        } finally {
            HAA_PRDR_SENDET = false;
            baueBox();
        }
    }


    // ===== [HASA-16] Erkundungsziele (EXDR) =====
    function hasaExdrSpeicherbasis(owner, galaxy, system) {
        return ['hasa_exdr_v1', HASA_RUNDE_SCHLUESSEL, owner, galaxy, system].join(':');
    }

    function hasaExdrZielAusText(text) {
        const fund = prdrNormalisiereText(text).match(/(?:Neues System erforscht!?|Sonde erreicht|Zielsystem)\s*([^()]{1,100}?)\s*\(\s*(\d+)\s*:\s*(\d+)\s*\)/i);
        if (!fund) return null;
        const galaxy = Number(fund[2]), system = Number(fund[3]);
        return galaxy >= 1 && galaxy <= 255 && system <= 99999
            ? { galaxy, system, name: fund[1].trim() } : null;
    }

    function hasaExdrZielindex(owner) {
        return ['hasa_exdr_v1', HASA_RUNDE_SCHLUESSEL, owner, 'ziele'].join(':');
    }

    function speichereHasaExdrAnkunft(owner, ziel, zeittext) {
        const spielzeit = prdrNormalisiereText(zeittext).match(/\b\d{2}\.\d{2}\.\d{4}\s+\d{2}:\d{2}:\d{2}\b/);
        const zeit = hasaMotivationStartzeit(spielzeit?.[0]);
        if (zeit === null) return false;
        const key = hasaExdrSpeicherbasis(owner, ziel.galaxy, ziel.system) + ':ankunft';
        const vorher = laden(key, null);
        const neuer = zeit > (vorher?.zeit ?? -Infinity);
        const koordinate = ziel.galaxy + ':' + ziel.system;
        if (!neuer && HAA_EXDR_INDEXSTAND?.owner === owner && HAA_EXDR_INDEXSTAND.ziele.has(koordinate)) return false;
        if (neuer) speichern(key, { zeit, name: ziel.name });
        const indexKey = hasaExdrZielindex(owner);
        const index = laden(indexKey, []);
        if (HAA_EXDR_INDEXSTAND?.owner !== owner) {
            HAA_EXDR_INDEXSTAND = { owner, ziele: new Set(index.map(e => e.galaxy + ':' + e.system)) };
        }
        const position = index.findIndex(e => e.galaxy === ziel.galaxy && e.system === ziel.system);
        const name = neuer ? ziel.name : vorher.name;
        const indexGeaendert = position === -1 || (neuer && index[position].name !== name);
        if (indexGeaendert) {
            const eintrag = { galaxy: ziel.galaxy, system: ziel.system, name };
            const aktualisiert = index.slice();
            if (position === -1) aktualisiert.push(eintrag);
            else aktualisiert[position] = eintrag;
            speichern(indexKey, aktualisiert);
            if (HAA_EXDR_LISTENANSICHT?.owner === owner) HAA_EXDR_LISTENANSICHT.neulesenAb = 0;
        }
        HAA_EXDR_INDEXSTAND.ziele.add(koordinate);
        return neuer || indexGeaendert;
    }

    function uebernehmeHasaExdrAnkunft(eintrag) {
        const owner = ereignisScannerBenutzer();
        if (!owner || !eintrag?.messageId || String(eintrag.ownerId) !== owner || eintrag.round !== HASA_RUNDE) return false;
        const betitelterBericht = /^Neues System erforscht(?:!|$)/i.test(eintrag.subject || '');
        for (const sicht of eintrag.observations || []) {
            const kopf = prdrNormalisiereText(sicht.headerText || (sicht.kind === 'overview' ? sicht.rawText : ''));
            if (!/\bAbt\.\s*Aufklärung\b/i.test(kopf) || (!betitelterBericht && !/Neues System erforscht!/i.test(kopf))) continue;
            const ziel = hasaExdrZielAusText(kopf) || (sicht.kind === 'report' ? hasaExdrZielAusText(sicht.rawText) : null);
            if (ziel && speichereHasaExdrAnkunft(owner, ziel, sicht.reportedTimeText || eintrag.reportedTimeText || kopf)) return true;
        }
        return false;
    }

    function hasaExdrListenansicht() {
        const owner = ereignisScannerBenutzer();
        if (!HAA_EXDR_LISTENANSICHT || HAA_EXDR_LISTENANSICHT.owner !== owner) {
            HAA_EXDR_LISTENANSICHT = { owner, offen: false, suche: '', seite: 0, neulesenAb: 0, ziele: [], treffer: null };
        }
        return HAA_EXDR_LISTENANSICHT;
    }

    function verbindeHasaExdrZielliste() {
        const details = document.getElementById('haa-exdr-zielbereich');
        if (!details) return;
        const zustand = hasaExdrListenansicht();
        const suche = document.getElementById('haa-exdr-suche');
        suche.value = zustand.suche;
        details.open = zustand.offen;
        details.ontoggle = () => {
            if (zustand.offen !== details.open) zustand.neulesenAb = 0;
            zustand.offen = details.open;
            aktualisiereHasaExdrZielliste();
        };
        suche.oninput = () => {
            zustand.suche = suche.value;
            zustand.seite = 0;
            zustand.treffer = null;
            aktualisiereHasaExdrZielliste();
        };
        document.getElementById('haa-exdr-zurueck').onclick = () => {
            zustand.seite--;
            aktualisiereHasaExdrZielliste();
        };
        document.getElementById('haa-exdr-weiter').onclick = () => {
            zustand.seite++;
            aktualisiereHasaExdrZielliste();
        };
    }

    function aktualisiereHasaExdrZielliste() {
        const details = document.getElementById('haa-exdr-zielbereich');
        if (!details?.open) return;
        const zustand = hasaExdrListenansicht();
        const jetzt = Date.now();
        if (zustand.neulesenAb <= jetzt) {
            const index = zustand.owner ? laden(hasaExdrZielindex(zustand.owner), []) : [];
            const alteNamen = new Map(zustand.ziele.map(ziel => [ziel.key, ziel.name]));
            zustand.ziele = index.slice().sort((a,b) => a.galaxy - b.galaxy || a.system - b.system).map(ziel => {
                const key = hasaExdrSpeicherbasis(zustand.owner, ziel.galaxy, ziel.system);
                // Ältere Indizes enthalten die Zielkoordinaten; der Name steht im Ankunftsbeleg.
                const name = ziel.name ?? alteNamen.get(key) ?? laden(key + ':ankunft', null)?.name ?? '';
                const koordinate = ziel.galaxy + ':' + ziel.system;
                return { key, name, koordinate, suchtext: (koordinate + ' ' + name).toLocaleLowerCase('de-DE') };
            });
            zustand.neulesenAb = jetzt + 60000;
            zustand.treffer = null;
        }
        if (!zustand.treffer) {
            const suche = zustand.suche.trim().toLocaleLowerCase('de-DE').replace(/\s*:\s*/g, ':');
            // Eine vollständige Koordinate soll nur das angegebene System finden.
            const genau = /^\d+:\d+$/.test(suche);
            zustand.treffer = suche ? zustand.ziele.filter(ziel =>
                genau ? ziel.koordinate === suche : ziel.suchtext.includes(suche)) : zustand.ziele;
        }
        const gesamt = zustand.treffer.length;
        const seiten = Math.max(1, Math.ceil(gesamt / HASA_EXDR_SEITENGROESSE));
        zustand.seite = Math.min(Math.max(0, zustand.seite), seiten - 1);
        const von = zustand.seite * HASA_EXDR_SEITENGROESSE;
        const eintraege = zustand.treffer.slice(von, von + HASA_EXDR_SEITENGROESSE);
        const inhalt = eintraege.map(ziel => {
            const ankunft = laden(ziel.key + ':ankunft', null);
            const blindSeit = laden(ziel.key + ':sichtverlust', null);
            const fehlt = ankunft && blindSeit !== null && blindSeit >= ankunft.zeit;
            return '<li>' + esc(ziel.koordinate + (ziel.name ? ' · ' + ziel.name : ''))
                + ' <span style="color:#b6bcc5;">– ' + (fehlt ? 'Sicht verloren' : 'Ankunft gemeldet') + '</span></li>';
        }).join('');
        const liste = document.getElementById('haa-exdr-ziele');
        if (liste.dataset.inhalt !== inhalt) {
            liste.dataset.inhalt = inhalt;
            liste.innerHTML = inhalt;
        }
        const status = document.getElementById('haa-exdr-zielstatus');
        const text = gesamt ? (von + 1) + '–' + (von + eintraege.length) + ' von ' + gesamt
            : zustand.suche.trim() ? 'Keine passenden Ziele' : 'Keine eigenen EXDR-Meldungen erfasst';
        if (status.textContent !== text) status.textContent = text;
        document.getElementById('haa-exdr-zurueck').disabled = zustand.seite === 0;
        document.getElementById('haa-exdr-weiter').disabled = zustand.seite >= seiten - 1;
    }

    function leseHasaExdrSystem(scan) {
        const owner = ereignisScannerBenutzer();
        if (!owner || !Number.isInteger(scan.galaxy) || !Number.isInteger(scan.system)) return null;
        const key = hasaExdrSpeicherbasis(owner, scan.galaxy, scan.system);
        const ankunft = laden(key + ':ankunft', null);
        const blindSeit = laden(key + ':sichtverlust', null);
        const stand = laden(key + ':stand', null);
        return { key, ankunft, blindSeit, stand,
            beleuchtet: !!ankunft && scan.state === 'visible' && (blindSeit === null || ankunft.zeit > blindSeit) };
    }

    function speichereHasaExdrSichtung(scan, info) {
        const tabelle = scan.state === 'visible' ? document.querySelector('table.OrbitTable') : null;
        const sichtbar = tabelle && ereignisIstSpieltext(tabelle, false)
            && Array.from(tabelle.rows).some(zeile => zeile.cells.length >= 3 && /^\d+$/.test(zeile.cells[0].textContent.trim()));
        if (scan.state !== 'not_explored' && !sichtbar) return;
        const sichtId = info.key + ':' + scan.state;
        if (HAA_EXDR_SICHTUNG?.id !== sichtId || HAA_EXDR_SICHTUNG.element !== tabelle) {
            HAA_EXDR_SICHTUNG = { id: sichtId, element: tabelle,
                zeit: HAA_EXDR_SICHTUNG ? Date.now() : (performance.timeOrigin || Date.now()) };
        }
        const zeit = HAA_EXDR_SICHTUNG.zeit;
        if (scan.state === 'not_explored') {
            if (zeit > (info.blindSeit ?? -Infinity)) speichern(info.key + ':sichtverlust', zeit);
            return;
        }
        const fingerabdruck = galascannerFingerabdruck(scan);
        if (fingerabdruck === HAA_EXDR_SICHTUNG.fingerabdruck) return;
        HAA_EXDR_SICHTUNG.fingerabdruck = fingerabdruck;
        if (info.stand && zeit < info.stand.zeit) return;
        if (fingerabdruck !== info.stand?.fingerabdruck || (info.blindSeit ?? 0) > (info.stand?.zeit ?? 0)) {
            speichern(info.key + ':stand', { scan, zeit, fingerabdruck });
        }
    }

    async function ladeHasaExdrEigenenArchivstand(scan, info) {
        const owner = ereignisScannerBenutzer();
        const spieler = HAA_SERVER_AUTH.playerName;
        if (!owner || !spieler || Date.now() < (HAA_EXDR_ARCHIV_ANFRAGEN.get(info.key) || 0)) return;
        HAA_EXDR_ARCHIV_ANFRAGEN.set(info.key, Infinity);
        const params = new URLSearchParams({ round: HASA_RUNDE, galaxy: scan.galaxy, system: scan.system });
        try {
            const antwort = await hasaJsonRequest({ url: HASA_GALAXY_READ_URL + '?' + params, timeout: 10000 });
            if (owner !== ereignisScannerBenutzer() || HAA_SERVER_AUTH.playerName !== spieler
                || Number(antwort.round) !== HASA_RUNDE || !Array.isArray(antwort.data)) return;
            const fund = antwort.data.find(e => e.data_owner === spieler && Number(e.galaxy) === scan.galaxy
                && Number(e.system) === scan.system && Array.isArray(e.planets));
            if (!fund || laden(info.key + ':stand', null)) return;
            const beobachtung = String(fund.last_observed_at || '').replace(' ', 'T');
            const zeit = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(beobachtung) ? beobachtung : beobachtung + 'Z');
            if (!Number.isFinite(zeit)) return;
            const stand = {
                ...scan, state: 'visible', safeToStore: false,
                systemName: fund.system_name, observedAt: new Date(zeit).toISOString(),
                planets: fund.planets.map(planet => ({ orbit: Number(planet.orbit), name: planet.name,
                    type: planet.type, ruler: planet.ruler, status: planet.status }))
            };
            speichern(info.key + ':stand', { scan: stand, zeit, fingerabdruck: galascannerFingerabdruck(stand) });
            planePrdrPruefung();
        } catch (_) {
            // Der lokale Stand bleibt bei einem Ausfall der HASA-Datenbank verfügbar.
        } finally {
            HAA_EXDR_ARCHIV_ANFRAGEN.set(info.key, Date.now() + 60000);
        }
    }

    function textHasaExdrLampe(beleuchtet) {
        return beleuchtet ? 'Eigene EXDR: Ankunft gemeldet'
            : 'EXDR war hier. Eigene Sonde derzeit unbestätigt.';
    }

    function baueHasaExdrLampe(beleuchtet) {
        const lampe = document.createElement('span');
        lampe.className = 'haa-exdr-lampe';
        lampe.setAttribute('role', 'img');
        setzeHasaExdrLampe(lampe, beleuchtet);
        return lampe;
    }

    function setzeHasaExdrLampe(lampe, beleuchtet) {
        lampe.dataset.hell = String(beleuchtet);
        lampe.title = textHasaExdrLampe(beleuchtet);
        lampe.setAttribute('aria-label', lampe.title);
    }

    function findeHasaExdrLampenplatz() {
        const tabelle = document.querySelector('table.OrbitTable');
        for (const zeile of tabelle?.rows || []) {
            const zellen = Array.from(zeile.cells);
            const planet = zellen.find(zelle => zelle.textContent.trim() === 'Planet');
            if (!planet || (zellen[0].textContent.trim() !== '?'
                && !zellen.some(zelle => zelle.textContent.trim() === 'Herrscher'))) continue;
            return planet;
        }
        // Andere Skins können die Spaltenüberschriften anders beschriften.
        return document.querySelector('.GalaxyContainerHeadText');
    }

    function aktualisiereHasaExdrWiederflug(scan, info) {
        const bisher = document.getElementById('haa-exdr-wiederflug');
        const koordinate = scan.galaxy + ':' + scan.system;
        const anbieten = scan.state === 'not_explored'
            || (scan.state === 'visible' && info?.ankunft && !info.beleuchtet);
        const galaxiesteuerung = document.getElementById('GalaxyContainerBodyBox');
        if (!anbieten || !galaxiesteuerung) {
            bisher?.remove();
            return;
        }
        if (bisher?.dataset.system === koordinate && bisher.nextElementSibling === galaxiesteuerung) return;
        bisher?.remove();
        const leiste = document.createElement('div');
        leiste.id = 'haa-exdr-wiederflug';
        leiste.className = 'haa-exdr-wiederflug';
        leiste.dataset.system = koordinate;
        const link = document.createElement('a');
        link.href = HASA_GAME_FLEET_PATH + '#hasa-exdr-ziel=' + koordinate;
        link.textContent = 'Flotte öffnen';
        leiste.append('Erkundungsziel ' + koordinate + ' · ', link);
        galaxiesteuerung.before(leiste);
    }

    function leseHasaExdrFlottenziel() {
        if (new URLSearchParams(location.search).get('cmd') !== 'fleet') return '';
        return location.hash.match(/^#hasa-exdr-ziel=(\d{1,3}:\d{1,5})$/)?.[1] || '';
    }

    function aktualisiereHasaExdrAnsicht(scan) {
        if (scan.state === 'galaxy_pending') {
            const koordinate = scan.galaxy + ':' + scan.system;
            for (const id of ['haa-exdr-galaxielampe', 'haa-exdr-wiederflug', 'haa-exdr-archiv']) {
                const element = document.getElementById(id);
                if (element && element.dataset.system !== koordinate) element.remove();
            }
            return;
        }
        const info = leseHasaExdrSystem(scan);
        if (info) speichereHasaExdrSichtung(scan, info);
        else HAA_EXDR_SICHTUNG = { id: null, element: null, zeit: Date.now() };
        aktualisiereHasaExdrWiederflug(scan, info);

        let lampe = document.getElementById('haa-exdr-galaxielampe');
        if (scan.state === 'visible' && info?.ankunft) {
            const element = findeHasaExdrLampenplatz();
            if (element && lampe?.parentElement !== element) {
                lampe?.remove();
                lampe = baueHasaExdrLampe(info.beleuchtet);
                lampe.id = 'haa-exdr-galaxielampe';
                element.prepend(lampe);
            }
            if (lampe) {
                lampe.dataset.system = scan.galaxy + ':' + scan.system;
                if (lampe.dataset.hell !== String(info.beleuchtet)) setzeHasaExdrLampe(lampe, info.beleuchtet);
            }
        } else {
            lampe?.remove();
        }

        const archiv = document.getElementById('haa-exdr-archiv');
        // Außerhalb des Spielformulars einfügen, damit kein Archiv die native Kopfzeile überdeckt.
        const galaxiesteuerung = document.getElementById('GalaxyContainerBodyBox');
        const zeigeArchiv = galaxiesteuerung && scan.state === 'not_explored' && (info?.ankunft || info?.stand);
        if (zeigeArchiv && !info.stand) ladeHasaExdrEigenenArchivstand(scan, info);
        const ansicht = zeigeArchiv ? info.key + ':' + (info.stand?.zeit || 0) + ':' + (info.ankunft?.zeit || 0) : '';
        if (archiv?.dataset.schluessel === ansicht && archiv.previousElementSibling === galaxiesteuerung) return;
        archiv?.remove();
        if (!zeigeArchiv) return;

        const panel = document.createElement('section');
        panel.id = 'haa-exdr-archiv';
        panel.className = 'haa-exdr-archiv';
        panel.dataset.schluessel = ansicht;
        panel.dataset.system = scan.galaxy + ':' + scan.system;
        const stand = info.stand?.scan;
        const ueberschrift = document.createElement('strong');
        const name = stand?.systemName || info.ankunft?.name || '';
        ueberschrift.textContent = 'Letzter bekannter Stand · ' + (name ? name + ' ' : '') + scan.galaxy + ':' + scan.system;
        if (info.ankunft) panel.append(baueHasaExdrLampe(false));
        panel.append(ueberschrift);
        const status = document.createElement('p');
        status.textContent = 'Derzeit keine Sicht' + (stand ? ' · zuletzt gesehen am ' +
            new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(stand.observedAt))
            : ' · noch keine Planetenansicht gespeichert');
        panel.append(status);
        if (stand) panel.insertAdjacentHTML('beforeend', baueHasaGalascannerTabelle(stand, hasaPrdrMarkenJeOrbit(stand), false));
        galaxiesteuerung.after(panel);
    }


    // ===== [HASA-17] Galaxiescanner, Markierungen und Serverübertragung =====
    function leseGalaxiesystemAusSichtbarerSeite() {
        const kopfElement = document.querySelector('#GalaxyContainerBodyBox .GalaxyContainerHeadText')
            || document.querySelector('.GalaxyContainerHeadText');
        const kopfText = kopfElement ? String(kopfElement.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const kopf = kopfText.match(
            /^(.*?)\s*\(System\s+(\d+)\s*:\s*(\d+)(?:\s+entdeckt\s+durch\s+(.+?))?\s*\)$/i
        );

        if (!kopf) {
            const sichtbarerKopf = kopfElement && !kopfElement.closest('.MessageContainer')
                && ereignisIstSpieltext(kopfElement, false);
            const blind = sichtbarerKopf
                && kopfText.match(/^System\s+(\d+)\s*:\s*(\d+)\s+wurde\s+noch\s+nicht\s+erforscht[!.]?$/i);
            if (blind) {
                return {
                    ok: true,
                    state: 'not_explored',
                    safeToStore: false,
                    galaxy: Number(blind[1]),
                    system: Number(blind[2]),
                    planets: [],
                    message: 'System ' + blind[1] + ':' + blind[2]
                        + ' nicht sichtbar – vorhandene Daten bleiben unangetastet.'
                };
            }
            return {
                ok: false,
                state: 'not_a_galaxy_system',
                safeToStore: false,
                planets: [],
                message: 'Öffne im Spiel ein Galaxiesystem, damit HASA es lesen kann.'
            };
        }

        const planeten = [];
        const tabelle = (kopfElement.closest('#GalaxyContainerBodyBox') || document).querySelector('table.OrbitTable');
        const zeilen = Array.from(tabelle?.rows || []);
        if (!tabelle || !ereignisIstSpieltext(kopfElement, false) || !ereignisIstSpieltext(tabelle, false)
            || !zeilen.some(zeile => zeile.cells.length >= 3 && /^\d+$/.test(text(zeile.cells[0])))) {
            return { ok: false, state: 'galaxy_pending', safeToStore: false,
                galaxy: Number(kopf[2]), system: Number(kopf[3]), planets: [],
                message: 'Horizon lädt die Planetenansicht.' };
        }
        zeilen.forEach(function (zeile) {
            const zellen = Array.from(zeile.cells || []);
            if (zellen.length < 3) return;
            const orbitText = String(zellen[0].textContent || '').trim();
            if (!/^\d+$/.test(orbitText)) return;
            const orbit = Number(orbitText);
            if (orbit < 1 || orbit > 255) return;

            const name = String(zellen[2].textContent || '').replace(/\s+/g, ' ').trim();
            if (!name) return;

            const typHtml = zellen[1].innerHTML || '';
            const typFund = typHtml.match(/(?:\/planets\/|both_p_type=)([A-Z0-9_]+)/i);
            const vollstaendig = zellen.length >= 7;
            planeten.push({
                orbit: orbit,
                name: name,
                type: typFund ? typFund[1].toUpperCase() : 'unknown',
                ruler: vollstaendig ? (String(zellen[3].textContent || '').trim() || null) : null,
                alliance: vollstaendig ? (String(zellen[4].textContent || '').trim() || null) : null,
                status: vollstaendig ? (String(zellen[5].textContent || '').trim() || null) : null
            });
        });

        return {
            ok: true,
            round: HASA_RUNDE,
            state: 'visible',
            safeToStore: true,
            galaxy: Number(kopf[2]),
            system: Number(kopf[3]),
            systemName: kopf[1].trim() || null,
            discoveredBy: kopf[4] ? kopf[4].trim() : null,
            observedAt: new Date().toISOString(),
            source: 'galaxy_view',
            visibility: 'private',
            planets: planeten,
            message: 'System erkannt.'
        };
    }

    function hasaPrdrSystemSchluessel(scan) {
        if (scan.state !== 'visible' || !HAA_SERVER_AUTH.authenticated
            || HAA_SERVER_AUTH.passwordChangeRequired || !HAA_SERVER_AUTH.userId) return null;
        return [HAA_SERVER_AUTH.userId, HASA_RUNDE, scan.galaxy, scan.system].join(':');
    }

    async function ladeHasaPrdrSystemzahlen(scan) {
        const schluessel = hasaPrdrSystemSchluessel(scan);
        if (!schluessel) return;
        const vorher = HAA_PRDR_SYSTEME.get(schluessel);
        if (vorher && Date.now() < vorher.naechsteAbfrage) return;
        const stand = { anzahl: vorher?.anzahl || new Map(), naechsteAbfrage: Infinity };
        HAA_PRDR_SYSTEME.set(schluessel, stand);
        const params = new URLSearchParams({ round: HASA_RUNDE, galaxy: scan.galaxy, system: scan.system });
        try {
            const antwort = await hasaJsonRequest({ url: HASA_GALAXY_READ_URL + '?' + params, timeout: 10000 });
            if (Number(antwort.round) !== HASA_RUNDE || !Array.isArray(antwort.data)) {
                throw new Error('Ungültige Antwort der Galaxiedatenbank');
            }
            const zahlen = new Map();
            for (const system of antwort.data) {
                if (Number(system.galaxy) !== scan.galaxy || Number(system.system) !== scan.system) continue;
                for (const planet of system.planets || []) {
                    const orbit = Number(planet.orbit);
                    const anzahl = Number(planet.report_count);
                    if (Number.isSafeInteger(orbit) && orbit > 0 && Number.isSafeInteger(anzahl) && anzahl > 0) {
                        zahlen.set(orbit, Math.max(anzahl, zahlen.get(orbit) || 0));
                    }
                }
            }
            stand.anzahl = zahlen;
        } catch (_) {
            // Der zuvor geladene Stand bleibt bis zur nächsten Abfrage sichtbar.
        } finally {
            stand.naechsteAbfrage = Date.now() + 60000;
            if (HAA_PRDR_SYSTEME.get(schluessel) === stand && istHasaFuerSitzungAktiv()) {
                aktualisierePrdrSymboleInGalaxie();
            }
        }
    }

    function hasaPrdrMarkenJeOrbit(scan) {
        const marken = new Map();
        if (scan.state !== 'visible') return marken;
        const prefix = scan.galaxy + ':' + scan.system + ':';
        const lokal = new Map();
        const berichte = laden(STORAGE_PRDR_BERICHTE, []);
        for (const bericht of Array.isArray(berichte) ? berichte : []) {
            const koordinaten = String(bericht?.targetPlanet?.coordinate || '');
            if (!koordinaten.startsWith(prefix)) continue;
            const orbit = Number(koordinaten.slice(prefix.length));
            lokal.set(orbit, (lokal.get(orbit) || 0) + 1);
        }
        const server = HAA_PRDR_SYSTEME.get(hasaPrdrSystemSchluessel(scan))?.anzahl;
        for (const planet of scan.planets) {
            if (planet.changedByEvent) continue;
            // Lokale und bereits übertragene Berichte können identisch sein.
            const anzahl = Math.max(lokal.get(planet.orbit) || 0, server?.get(planet.orbit) || 0);
            if (anzahl > 0) marken.set(planet.orbit, '★' + anzahl);
        }
        return marken;
    }

    function aktualisierePrdrSymboleInGalaxie() {
        const system = leseGalaxiesystemAusSichtbarerSeite();
        installiereHasaGalaxieMarkenStil();
        aktualisiereHasaExdrAnsicht(system);
        aktualisiereHasaExdrZielliste();
        if (system.state === 'galaxy_pending') return;
        const tabelle = system.state === 'visible' ? document.querySelector('table.OrbitTable') : null;
        const scanner = document.getElementById('haa-prdr-scanner-tabelle');
        const archiv = document.querySelector('#haa-exdr-archiv table');
        if (!tabelle && !scanner && !archiv) return;
        const anzeige = hasaGalascannerAnzeigeScan(system);
        if (anzeige.state !== 'visible') return;
        const scan = system.state === 'not_explored' ? anzeige : projiziereHasaAsfiInLokalenScan(anzeige);
        ladeHasaPrdrSystemzahlen(scan);
        const marken = hasaPrdrMarkenJeOrbit(scan);
        function setzeMarke(zelle, orbit) {
            const marke = marken.get(orbit);
            if (marke && zelle.dataset.hasaPrdr !== marke) zelle.dataset.hasaPrdr = marke;
            else if (!marke && zelle.hasAttribute('data-hasa-prdr')) delete zelle.dataset.hasaPrdr;
        }
        if (tabelle) for (const zeile of tabelle.rows) {
            if (zeile.cells[2]) setzeMarke(zeile.cells[2], Number(zeile.cells[0].textContent.trim()));
        }
        const nebentabellen = [archiv, scanner?.dataset.system === scan.galaxy + ':' + scan.system ? scanner : null];
        for (const nebentabelle of nebentabellen) {
            if (!nebentabelle) continue;
            for (const zelle of nebentabelle.querySelectorAll('[data-hasa-orbit]')) {
                setzeMarke(zelle, Number(zelle.dataset.hasaOrbit));
            }
        }
    }

    function installiereHasaGalaxieMarkenStil() {
        if (document.getElementById('haa-prdr-symbole-stil')) return;
        const stil = document.createElement('style');
        stil.id = 'haa-prdr-symbole-stil';
        // Pseudoelemente halten die ausgelesenen System- und Planetennamen unverändert.
        stil.textContent = 'table.OrbitTable [data-hasa-prdr]::after,#haa-prdr-scanner-tabelle [data-hasa-prdr]::after,#haa-exdr-archiv [data-hasa-prdr]::after'
            + '{content:attr(data-hasa-prdr);display:inline-block;margin-left:.35em;color:#e3c88e;font-size:.78em;font-weight:600;white-space:nowrap}'
            + '.haa-exdr-lampe{display:inline-block;box-sizing:border-box;width:.82em;height:.82em;margin:0 .5em 0 .12em;'
            + 'vertical-align:middle;border:2px solid #e0e6ee;border-radius:50%;background:#344150;box-shadow:0 0 0 1px #243143}'
            + '.haa-exdr-lampe[data-hell="true"]{border:1px solid #18291b;background:#92fa55;box-shadow:0 0 0 1px #c5fdb0}'
            + '.OrbitTable :is(td,th):has(>#haa-exdr-galaxielampe){position:relative}'
            + '.OrbitTable :is(td,th)>#haa-exdr-galaxielampe{position:absolute;inset-inline-start:.35em;top:50%;transform:translateY(-50%);margin:0}'
            + '.haa-exdr-wiederflug{margin:.4em 0;color:#e0e6ee}'
            + '.haa-exdr-wiederflug a{display:inline-block;padding:.2em .55em;border:1px solid #687386;border-radius:.25em;background:#344150;color:#dcecff;font-weight:600}'
            + '.haa-exdr-archiv{max-width:42rem;margin:.5em 0;padding:.6em;border:1px solid #687386;background:#292d35;color:#c6cbd3}'
            + '.haa-exdr-archiv p{margin:.25em 0 .5em}.haa-exdr-archiv table{font-size:.92em}';
        document.head.appendChild(stil);
    }

    function galascannerPayload(scan) {
        return {
            round: HASA_RUNDE,
            galaxy: scan.galaxy,
            galaxy_type: 'unknown',
            system: scan.system,
            system_name: scan.systemName || null,
            discovered_by: scan.discoveredBy || null,
            observer: HAA_SERVER_AUTH.playerName || null,
            observed_at: scan.observedAt || new Date().toISOString(),
            source: 'galaxy_view',
            visibility: scan.visibility || 'private',
            planets: (scan.planets || []).map(function (planet) {
                return {
                    orbit: planet.orbit,
                    name: planet.name || null,
                    type: planet.type || 'unknown',
                    ruler: planet.ruler || null,
                    alliance: planet.alliance || null,
                    status: planet.status || null,
                    visibility: scan.visibility || 'private'
                };
            })
        };
    }

    function galascannerApiSchluessel(abfragen) {
        let schluessel = String(laden(STORAGE_GALASCAN_API_KEY, '') || '').trim();
        if (schluessel || !abfragen) return schluessel;
        schluessel = String(window.prompt(
            'HASA-API-Schlüssel eingeben. Er wird nur lokal in Tampermonkey gespeichert:', ''
        ) || '').trim();
        if (schluessel) speichern(STORAGE_GALASCAN_API_KEY, schluessel);
        return schluessel;
    }

    function galascannerRequest(payload, apiSchluessel, csrf) {
        return hasaJsonRequest({
            method: 'POST',
            url: HASA_GALASCAN_API_URL,
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json; charset=UTF-8',
                'X-HASA-Key': apiSchluessel,
                'X-HASA-CSRF': csrf
            },
            data: JSON.stringify(payload)
        });
    }

    function galascannerAufnahmeAktiv() {
        return HASA_RUNDE_SERVERUEBERTRAGUNG_AKTIV
            && istHasaFuerSitzungAktiv();
    }

    function galascannerFingerabdruck(scan) {
        return JSON.stringify({
            galaxy: scan.galaxy,
            system: scan.system,
            systemName: scan.systemName || null,
            discoveredBy: scan.discoveredBy || null,
            planets: scan.planets || []
        });
    }

    function planeAutomatischeGalascannerAufnahme(scan) {
        if (!galascannerAufnahmeAktiv() || !scan || !scan.ok
                || scan.state !== 'visible' || !scan.safeToStore) return;

        const fingerabdruck = galascannerFingerabdruck(scan);
        if (galascannerVorgemerkt.has(fingerabdruck)) return;

        galascannerVorgemerkt.add(fingerabdruck);
        galascannerWarteschlange.push({
            fingerabdruck: fingerabdruck,
            scan: JSON.parse(JSON.stringify(scan))
        });
        setTimeout(verarbeiteGalascannerWarteschlange, 0);
    }

    async function verarbeiteGalascannerWarteschlange() {
        if (galascannerSendet || !galascannerAufnahmeAktiv()
                || galascannerWarteschlange.length === 0) return;

        await aktualisiereHasaServerAnmeldung(false);
        if (!hasaServerSchreibbereit()) return;

        const apiSchluessel = galascannerApiSchluessel(false);
        if (!apiSchluessel) {
            galascannerWarteschlange.length = 0;
            return;
        }

        const eintrag = galascannerWarteschlange.shift();
        const scan = eintrag.scan;
        galascannerSendet = true;
        try {
            await galascannerRequest(
                galascannerPayload(scan), apiSchluessel, HAA_SERVER_AUTH.csrf
            );
            galascannerServerStatus = null;
        } catch (fehler) {
            behandleHasaServerAuthFehler(fehler);
            const text = String(fehler && fehler.message ? fehler.message : fehler);
            const authFehler = ['login_required', 'csrf_invalid', 'password_change_required']
                .includes(String(fehler && fehler.code || ''));
            if (authFehler) {
                galascannerWarteschlange.unshift(eintrag);
            } else {
                galascannerVorgemerkt.delete(eintrag.fingerabdruck);
            }
            if ((fehler && fehler.code) === 'unauthorized') {
                speichern(STORAGE_GALASCAN_API_KEY, '');
                galascannerWarteschlange.length = 0;
            }
            galascannerServerStatus = {
                ok: false,
                text: (fehler && fehler.code) === 'unauthorized'
                    ? 'Automatische Übertragung: API-Schlüssel wurde abgelehnt.'
                    : 'System ' + scan.galaxy + ':' + scan.system
                        + ' konnte nicht gespeichert werden: ' + text
            };
        } finally {
            galascannerSendet = false;
            baueBox();
            setTimeout(verarbeiteGalascannerWarteschlange, 0);
        }
    }

    function pruefeSichtbaresGalaxiesystem() {
        if (!istHasaFuerSitzungAktiv()) return;
        const scan = leseGalaxiesystemAusSichtbarerSeite();
        aktualisiereHasaAsfiAusScan(scan);
        planeAutomatischeGalascannerAufnahme(scan);
    }

    function installiereAutomatischenGalaxiescan() {
        if (HAA_GALASCAN_TIMER) return;
        pruefeSichtbaresGalaxiesystem();
        HAA_GALASCAN_TIMER = setInterval(function(){planeHasaHintergrundarbeit('galaxie-scan',pruefeSichtbaresGalaxiesystem);}, 35000);
    }


    // ===== [HASA-18] HASA-Anmeldung, Galaxiedatenbank und Listen =====
    function hasaAnmeldeProblemText() {
        if (HAA_SERVER_AUTH.error) return 'Anmeldestatus nicht erreichbar: ' + HAA_SERVER_AUTH.error;
        if (HAA_SERVER_AUTH.passwordChangeRequired) return 'Bitte den ersten Passwortwechsel auf der HASA-Webseite abschließen.';
        if (HAA_SERVER_AUTH.checkedAt && !HAA_SERVER_AUTH.authenticated) {
            return 'Keine HASA-Sitzung im Spiel erkannt. Wenn die HASA-Webseite bereits angemeldet ist: gleichen Browser und dasselbe Profil verwenden; Cookiezugriff von Tampermonkey prüfen. Der API-Schlüssel ersetzt die Anmeldung nicht.';
        }
        return '';
    }

    async function pruefeHasaAnmeldungNachRueckkehr(manuell) {
        if (!manuell && !istHasaFuerSitzungAktiv()) return;
        await aktualisiereHasaServerAnmeldung(true);
        HAA_ANMELDEHINWEIS = '';
        if (hasaServerSchreibbereit()) {
            verarbeiteGalascannerWarteschlange();
            verarbeitePrdrUebertragung();
        }
        baueBox();
    }

    function oeffneHasaAnmeldung() {
        HAA_ANMELDEHINWEIS = 'Nach der Anmeldung zum Spiel zurückkehren; HASA prüft den Status automatisch.';
        try {
            if (HAA_ANMELDEFENSTER && !HAA_ANMELDEFENSTER.closed) {
                HAA_ANMELDEFENSTER.focus();
            } else {
                HAA_ANMELDEFENSTER = window.open(HASA_LOGIN_URL, 'HASA_Anmeldung');
                if (HAA_ANMELDEFENSTER) {
                    HAA_ANMELDEFENSTER.opener = null;
                    HAA_ANMELDEFENSTER.focus();
                } else HAA_ANMELDEHINWEIS = 'Der Browser hat den Anmeldereiter blockiert. Bitte das Öffnen für diesen Klick erlauben.';
            }
        } catch (_) {
            HAA_ANMELDEHINWEIS = 'Der Anmeldereiter ist nicht erreichbar. Bitte direkt ' + HASA_LOGIN_BASE_URL + ' öffnen und danach den Anmeldestatus prüfen.';
        }
        baueBox();
    }

    function installiereHasaAnmeldungspruefung() {
        if (!HAA_AUTH_RUECKKEHR_INSTALLIERT) {
            HAA_AUTH_RUECKKEHR_INSTALLIERT = true;
            window.addEventListener('focus', function () { pruefeHasaAnmeldungNachRueckkehr(false); });
            document.addEventListener('visibilitychange', function () {
                if (document.visibilityState === 'visible') pruefeHasaAnmeldungNachRueckkehr(false);
            });
        }
        if (HAA_AUTH_TIMER) return;
        HAA_AUTH_TIMER = setInterval(async function () {
            const vorher = HAA_SERVER_AUTH.authenticated;
            const vorherBenutzeradmin = HAA_SERVER_AUTH.isUserAdmin;
            const vorherigesProblem = hasaAnmeldeProblemText();
            await aktualisiereHasaServerAnmeldung(true);
            if (HAA_SERVER_AUTH.authenticated) {
                HAA_ANMELDEHINWEIS = '';
                verarbeiteGalascannerWarteschlange();
                verarbeitePrdrUebertragung();
            }
            if (vorher !== HAA_SERVER_AUTH.authenticated
                    || vorherBenutzeradmin !== HAA_SERVER_AUTH.isUserAdmin
                    || vorherigesProblem !== hasaAnmeldeProblemText()) baueBox();
        }, 30000);
    }

    function galaxieDatenbankUrlMitStandort() {
        const sichtbar = leseGalaxiesystemAusSichtbarerSeite();
        const gespeichert = laden(STORAGE_GALASCAN_LETZTER_STAND, null);
        const stand = sichtbar && sichtbar.state === 'visible' ? sichtbar
            : (gespeichert && gespeichert.state === 'visible' ? gespeichert : null);
        const url = new URL(HASA_GALAXY_DB_URL);
        url.searchParams.set('round', String(HASA_RUNDE));
        if (stand && Number.isFinite(Number(stand.galaxy)) && Number.isFinite(Number(stand.system))) {
            url.searchParams.set('galaxy', String(Number(stand.galaxy)));
            url.searchParams.set('system', String(Number(stand.system)));
        }
        return url.href;
    }

    function verbindeGalascannerButtons() {
        const exdrFlottenziel = document.getElementById('haa-exdr-flottenziel');
        if (exdrFlottenziel) exdrFlottenziel.onfocus = () => exdrFlottenziel.select();
        const magazin = document.getElementById('haa-galaxymag');
        if (magazin) magazin.onclick = oeffneHasaMagazin;
        const listen = document.getElementById('haa-listen');
        const listenTaste = document.getElementById('haa-listen-oeffnen');
        if (listen && listenTaste) listenTaste.onclick = function () {
            const offen = listen.hidden;
            listen.hidden = !offen;
            listenTaste.setAttribute('aria-expanded', String(offen));
        };
        [['haa-events-scans','hub'],['haa-ressourcen','production'],['haa-kampfbericht','combat']].forEach(function(eintrag){
            const button=document.getElementById(eintrag[0]);
            if(button)button.onclick=function(){window.open(HASA_EVENT_LIST+'?view='+eintrag[1]+'&round='+HASA_RUNDE,'_blank','noopener');};
        });
        const adressbuch=document.getElementById('haa-adressbuch');
        if(adressbuch)adressbuch.onclick=function(){window.open(HASA_ADDRESS_API+'?round='+HASA_RUNDE,'_blank','noopener');};
        const datenbank = document.getElementById('haa-galascan-datenbank');
        if (datenbank) {
            datenbank.onclick = function () {
                const fenster = window.open(galaxieDatenbankUrlMitStandort(), '_blank');
                if (fenster) fenster.opener = null;
            };
        }

        const anmeldung = document.getElementById('haa-galascan-anmeldung');
        if (anmeldung) {
            anmeldung.onclick = oeffneHasaAnmeldung;
        }

        const statusPruefen = document.getElementById('haa-anmeldestatus-pruefen');
        if (statusPruefen) statusPruefen.onclick = function () { pruefeHasaAnmeldungNachRueckkehr(true); };

        const benutzerverwaltung = document.getElementById('haa-galascan-benutzerverwaltung');
        if (benutzerverwaltung) {
            benutzerverwaltung.onclick = function () {
                const fenster = window.open(HASA_USER_ADMIN_URL, '_blank');
                if (fenster) fenster.opener = null;
            };
        }

        const schluessel = document.getElementById('haa-galascan-schluessel');
        if (schluessel && !galascannerApiSchluessel(false)) {
            schluessel.onclick = function () {
                const neu = String(window.prompt(
                    'Neuen HASA-API-Schlüssel eingeben. Leer lassen zum Abbrechen:', ''
                ) || '').trim();
                if (!neu) return;
                speichern(STORAGE_GALASCAN_API_KEY, neu);
                galascannerServerStatus = null;
                baueBox();
                pruefeSichtbaresGalaxiesystem();
                verarbeiteGalascannerWarteschlange();
                verarbeitePrdrUebertragung();
            };
        }
    }

    function baueHasaWerkzeugleisteHtml() {
        const scan = leseGalaxiesystemAusSichtbarerSeite();
        const anzeigeScan = scan.state === 'visible' ? scan : (laden(STORAGE_GALASCAN_LETZTER_STAND, null) || scan);
        const berichte = laden(STORAGE_PRDR_BERICHTE, []);
        const sichereSondenBerichte = Array.isArray(berichte) ? berichte : [];
        let html = '';
        const uebertragen = sichereSondenBerichte.filter(function (bericht) {
            return bericht && bericht.serverUploadedAt;
        }).length;
        const lokalTitel = 'Sondenerfassung aktiv: ' + sichereSondenBerichte.length
            + ' lokal gespeichert';
        let transferFarbe = '#888';
        let transferTitel = 'Anmeldestatus wird geprüft';
        if (HAA_SERVER_AUTH.error) {
            transferTitel = 'Anmeldestatus nicht erreichbar: ' + HAA_SERVER_AUTH.error;
        } else if (HAA_SERVER_AUTH.checkedAt && !HAA_SERVER_AUTH.authenticated) {
            transferTitel = HAA_SERVER_AUTH.error
                ? 'HASA-Anmeldung konnte nicht geprüft werden: ' + HAA_SERVER_AUTH.error
                : 'Nicht bei HASA angemeldet; lokale Erfassung läuft weiter';
        } else if (HAA_SERVER_AUTH.passwordChangeRequired) {
            transferTitel = 'Bitte zuerst das HASA-Startpasswort ändern';
        } else if (HAA_SERVER_AUTH.authenticated && !galascannerApiSchluessel(false)) {
            transferTitel = 'API-Schlüssel für die Übertragung fehlt';
        } else if (HAA_SERVER_AUTH.authenticated) {
            transferTitel = 'Automatische Runde-8-Übertragung bereit';
        }
        if (istPrdrUebertragungAktiv()) {
            transferFarbe = HAA_PRDR_STATUS && !HAA_PRDR_STATUS.ok ? '#FF7777' : '#7CFF7C';
            transferTitel = HAA_PRDR_STATUS && !HAA_PRDR_STATUS.ok
                ? HAA_PRDR_STATUS.text
                : 'Automatische Sonden-Übertragung: ' + uebertragen + ' übertragen';
        }
        let scannerFarbe = '#888';
        let scannerTitel = 'Kein Galaxiesystem geöffnet';
        if (scan.state === 'visible') {
            if (!HAA_SERVER_AUTH.authenticated) {
                scannerFarbe = '#FFD27C';
                scannerTitel = 'Runde 8 lokal erkannt; bitte bei HASA anmelden';
            } else if (!galascannerApiSchluessel(false)) {
                scannerTitel = 'Galaxiesystem erkannt; API-Schlüssel fehlt';
            } else {
                scannerFarbe = galascannerServerStatus && !galascannerServerStatus.ok ? '#FF7777' : '#7CFF7C';
                scannerTitel = galascannerServerStatus && !galascannerServerStatus.ok
                    ? galascannerServerStatus.text : 'Aktuelles Galaxiesystem erkannt und automatisch sendbar';
            }
        } else if (anzeigeScan.state === 'visible') {
            scannerTitel = 'Gespeicherte Ansicht; nicht sendbar';
        }
        html += '<div id="haa-werkzeuge" role="toolbar" aria-label="HASA Werkzeuge" style="min-height:28px;display:flex;flex-wrap:nowrap;align-items:center;gap:7px;margin:4px 0 7px;max-width:100%;overflow-x:auto;white-space:nowrap;">'
            + '<span title="' + esc(lokalTitel) + '" style="color:#7CFF7C;cursor:help;">●</span>'
            + '<span title="' + esc(transferTitel) + '" style="color:' + transferFarbe + ';cursor:help;">●</span>'
            + '<span title="' + esc(scannerTitel) + '" style="color:' + scannerFarbe + ';cursor:help;">●</span>'
            + (!HAA_SERVER_AUTH.authenticated
                ? '<button id="haa-galascan-anmeldung" type="button" style="flex:0 0 auto;font-size:11px;cursor:pointer;">Anmelden</button><button id="haa-anmeldestatus-pruefen" type="button" style="flex:0 0 auto;font-size:11px;cursor:pointer;">Anmeldestatus prüfen</button>'
                : '')
            + (HASA_RUNDE_SERVERUEBERTRAGUNG_AKTIV && !galascannerApiSchluessel(false)
                ? '<button id="haa-galascan-schluessel" type="button" style="flex:0 0 auto;font-size:11px;cursor:pointer;">API-Schlüssel</button>'
                : '')
            + '<button id="haa-listen-oeffnen" type="button" aria-expanded="false" aria-controls="haa-listen" style="flex:0 0 auto;font-weight:bold;">Listen</button>'
            + '<button id="haa-galaxymag" type="button" style="flex:0 0 auto;">GalaxyMag</button>'
            + (HAA_SERVER_AUTH.authenticated && HAA_SERVER_AUTH.isUserAdmin
                ? '<button id="haa-galascan-benutzerverwaltung" type="button" '
                    + 'style="flex:0 0 auto;font-size:11px;font-weight:bold;cursor:pointer;">Zur Benutzerverwaltung</button>'
                : '')
            + '</div>';
        html += '<div id="haa-listen" hidden style="margin:4px 0 7px;">'
            + '<div aria-label="HASA-Listen" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">'
            + '<button id="haa-galascan-datenbank" type="button">Galaxiedatenbank</button>'
            + '<button id="haa-events-scans" type="button">Ereignisse und Scans</button>'
            + '<button id="haa-ressourcen" type="button">Ressourcen und Produktion</button>'
            + '<button id="haa-kampfbericht" type="button">Kampfberichte</button>'
            + '<button id="haa-adressbuch" type="button">Adressbuch</button>'
            + '</div></div>';
        const traderWarning=baueHasaHaendlerWarnungHtml();
        html+='<div id="haa-haendler-warnung" role="status"'+(traderWarning?'':' hidden')+' style="font-size:12px;white-space:normal;margin:4px 0 8px;padding:8px;border:2px solid #ef4444;border-radius:4px;color:#fecaca;">'+traderWarning+'</div>';
        const buildingWarning=baueHasaGebaeudeWarnungHtml();
        html+='<div id="haa-gebaeude-warnung" role="status"'+(buildingWarning?'':' hidden')+' style="font-size:12px;white-space:normal;margin:4px 0 8px;padding:8px;border:2px solid #b27b38;border-radius:4px;color:#ffdc85;">'+buildingWarning+'</div>';
        const wasteWarning=baueHasaAbfallWarnungHtml();
        html+='<div id="haa-abfall-warnung" role="status"'+(wasteWarning?'':' hidden')+' style="font-size:12px;white-space:normal;margin:4px 0 8px;padding:8px;border:2px solid #ef4444;border-radius:4px;color:#fecaca;">'+wasteWarning+'</div>';
        const videoErinnerung=baueHasaVideoErinnerungHtml();
        html+='<div id="haa-video-erinnerung" role="status"'+(videoErinnerung?'':' hidden')+' style="font-size:12px;white-space:normal;overflow-wrap:anywhere;margin:4px 0 8px;padding:6px;border:1px solid #94752d;border-radius:4px;color:#ffdc85;">'+videoErinnerung+'</div>';
        const anmeldehinweis = HAA_ANMELDEHINWEIS || hasaAnmeldeProblemText();
        if (anmeldehinweis) html += '<div id="haa-anmeldehinweis" role="status" style="font-size:11px;white-space:normal;margin:3px 0 6px;">' + esc(anmeldehinweis) + '</div>';
        const exdrZiel = leseHasaExdrFlottenziel();
        if (exdrZiel) html += '<p style="margin:5px 0;"><label for="haa-exdr-flottenziel">Erkundungsziel</label> '
            + '<input id="haa-exdr-flottenziel" readonly value="' + esc(exdrZiel) + '" style="width:7em;"></p>';

        return html;
    }

    function hasaGalascannerAnzeigeScan(scan) {
        if (scan.state === 'visible') return scan;
        if (scan.state === 'not_explored') return leseHasaExdrSystem(scan)?.stand?.scan || scan;
        const letzterStand = laden(STORAGE_GALASCAN_LETZTER_STAND, null);
        return letzterStand?.state === 'visible' ? letzterStand : scan;
    }

    function baueGalascannerImportHtml() {
        const scan = leseGalaxiesystemAusSichtbarerSeite();
        if (scan.state === 'visible') {
            aktualisiereHasaAsfiAusScan(scan);
            speichern(STORAGE_GALASCAN_LETZTER_STAND, scan);
        }
        const archiv = scan.state === 'not_explored';
        const anzeige = hasaGalascannerAnzeigeScan(scan);
        const anzeigeScan = archiv ? anzeige : projiziereHasaAsfiInLokalenScan(anzeige);
        const marken = hasaPrdrMarkenJeOrbit(anzeigeScan);
        return '<div style="padding:4px 0 2px 0;">'
            + (archiv ? '<p style="color:#aaa;">' + (anzeigeScan.state === 'visible' ? 'Letzter bekannter Stand'
                : 'Derzeit keine Sicht') + ' · ' + esc(scan.galaxy + ':' + scan.system) + '</p>' : '')
            + (anzeigeScan.state === 'visible'
                ? '<div style="font-size:.92em;color:#c6cbd3;">' + esc(anzeigeScan.galaxy + ':' + anzeigeScan.system
                    + (anzeigeScan.systemName ? ' · ' + anzeigeScan.systemName : '')) + '</div>'
                  + baueHasaGalascannerTabelle(anzeigeScan, marken, true, archiv) : '')
            + '<details id="haa-exdr-zielbereich" style="margin-top:5px;"><summary>Eigene EXDR-Ziele</summary>'
            + '<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:5px;">'
            + '<input id="haa-exdr-suche" type="search" aria-label="EXDR-Ziele suchen" placeholder="System oder Koordinate" style="flex:1 1 11em;min-width:0;">'
            + '<button id="haa-exdr-zurueck" type="button" aria-label="Vorherige Seite" title="Vorherige Seite" disabled>‹</button>'
            + '<button id="haa-exdr-weiter" type="button" aria-label="Nächste Seite" title="Nächste Seite" disabled>›</button>'
            + '<output id="haa-exdr-zielstatus" aria-live="polite"></output></div><ul id="haa-exdr-ziele"></ul></details></div>';
    }

    function baueHasaGalascannerTabelle(anzeigeScan, marken, scanner, archiv = !scanner) {
        let html = '<table' + (scanner ? ' id="haa-prdr-scanner-tabelle" data-system="'
            + esc(anzeigeScan.galaxy + ':' + anzeigeScan.system) + '"' : '')
            + ' style="width:100%;margin-top:2px;border-collapse:collapse;color:' + (archiv ? '#c6cbd3' : '#eee') + ';">';
        html += '<tr style="color:#aaa;"><td>Orbit</td><td>Planet</td><td>Typ</td><td>Herrscher</td><td>Status</td></tr>';
        for (let orbit = 1; orbit <= 14; orbit++) {
            const planet = anzeigeScan.planets.find(function (eintrag) {
                return eintrag.orbit === orbit;
            });
            if (planet) {
                const marke = marken.get(orbit);
                html += '<tr><td>' + esc(orbit) + '</td><td data-hasa-orbit="' + orbit + '"'
                    + (marke ? ' data-hasa-prdr="' + esc(marke) + '"' : '') + '>' + esc(planet.name) + '</td>';
                html += '<td>' + esc(planet.type) + '</td><td>' + esc(planet.ruler || '–') + '</td>';
                html += '<td>' + esc(planet.status || '–') + '</td></tr>';
            } else {
                html += '<tr style="color:#777;"><td>' + esc(orbit)
                    + '</td><td>– leer –</td><td>–</td><td>–</td><td>–</td></tr>';
            }
        }
        return html + '</table>';
    }

    /*
     * hasa-Positionswerte ab 0.7 Beta
     *
     * Die Position der hasa-Box hängt NICHT mehr vom Text „Ascension“ ab.
     * Ascension entscheidet nur noch über den INHALT der Box.
     *
     * Grundlage ist der feste Horizon-Spielbereich:
     *   - linke Navigation: 128px
     *   - nutzbarer linker Spielbereich: ca. 642px
     *   - daraus ergibt sich als Standard-Anker: 128 + 642 = 770px
     *
     * Falls Horizon in einem Skin/Zoom minimal abweicht, sind nur diese
     * Werte anzupassen. Keine Pixelwerte mehr tief in der Funktion.
     */

    // ===== [HASA-19] Oberflächen-, Speicher- und Planungsgrundlagen =====
    const HASA_POSITION = {
        SPIEL_LINKS_X: 128,
        SPIEL_BREITE_X: 642,
        BOX_X_OFFSET: 0,
        BOX_OBEN_Y: 132,
        BOX_Y_OFFSET: 0,
        RAND_RECHTS_MIN: 12,

        // 0.8.2 Beta:
        // Optischer Standardanker:
        //   oben  = Oberkante der Buddies-Leiste
        //   links = linke Kante des Nachrichten-/Chatfensters unten
        // Wenn einer der Anker nicht gefunden wird, greift der alte Fallback.
        BUDDIES_Y_FALLBACK: 68,
        CHAT_LINKS_FALLBACK: 286,
        ANKER_Y_OFFSET: 0,
        ANKER_X_OFFSET: 0,

        // 0.8.3 Beta:
        // Anker nur übernehmen, wenn sie plausibel zum großen Horizon-Layout passen.
        // So vermeiden wir, dass HASA an einer kleinen Mini-Box oben links kleben bleibt.
        BUDDIES_MIN_LINKS: 350,
        BUDDIES_MAX_OBEN: 160,
        CHAT_MIN_OBEN_ANTEIL: 0.45,
        CHAT_MIN_LINKS: 120,
        CHAT_MIN_BREITE: 500,

        // 0.9.6 Beta: Magnetisches Einrasten beim Verschieben.
        SNAP_ABSTAND: 18
    };

    const STORAGE_FAVORITEN = 'haa_favoriten_v05';
    const STORAGE_SPALTEN = 'haa_spalten_v05';
    const STORAGE_ZU = 'haa_zu_v05';
    const STORAGE_BAUALARM = 'haa_baualarm_v055';
    const STORAGE_BAUSTATUS = 'haa_baustatus_v060_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_ALARM_AUSGELOEST = 'haa_alarm_ausgeloest_v060_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_FENSTER_POSITION = 'haa_fenster_position_v090';
    const STORAGE_FENSTER_GROESSE = 'haa_fenster_groesse_v111';
    const STORAGE_ASCENSION_STATUS = 'haa_ascension_status_v091_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_ZIEL = 'haa_ziel_v095';
    const STORAGE_VORLAUF = 'haa_vorlauf_v095';
    const STORAGE_VORALARM_AUSGELOEST = 'haa_voralarm_ausgeloest_v095_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_BAUUEBERWACHUNG = 'haa_bauueberwachung_v099_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_FORSCHUNGSUEBERWACHUNG = 'haa_forschungsueberwachung_v101b_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_TECHTREE_GRAPH = 'haa_techtree_graph_v103i';
    const STORAGE_TECHTREE_STATUS = 'haa_techtree_status_v103f';
    const STORAGE_TECHTREE_DEBUG = 'haa_techtree_debug_v103g';
    const TECHTREE_DIAGNOSE_ANZEIGEN = false;
    const STORAGE_UI_BOX_ZU = 'haa_ui_box_zu_v101e1';
    const STORAGE_UI_AKTIVER_BEREICH = 'haa_ui_aktiver_bereich_v101e2';
    const STORAGE_UI_SCROLL = 'haa_ui_scroll_v101e2';
    const STORAGE_TECHTREE_SPIELSTAND = 'haa_techtree_spielstand_v102_' + HASA_RUNDE_SCHLUESSEL;
    const STORAGE_TECHTREE_ERLEDIGT_ZEIGEN = 'haa_techtree_erledigt_zeigen_v102';
    const STORAGE_STAN_STAMMDATEN = 'haa_stan_stammdaten_v103';
    const STORAGE_STAN_VERSIONEN = 'haa_stan_versionen_v103a';
    const STORAGE_STAN_STATUS = 'haa_stan_status_v103';
    const STORAGE_STAN_ZIELKATALOG = 'haa_stan_zielkatalog_v1';
    const STORAGE_STAN_AUSWAHL = 'haa_stan_auswahl_v103';
    const STORAGE_STAN_NAVIGATION = 'haa_stan_navigation_v103';
    const STORAGE_STAN_AUSWAHL_OFFEN = 'haa_stan_auswahl_offen_v103b';
    const STORAGE_SEITENSCAN_STATUS = 'haa_seitenscan_status_v103';
    const HASA_INDEXEDDB_NAME = 'hasa_lokale_daten_v1';
    const HASA_INDEXEDDB_VERSION = 1;
    const HASA_INDEXEDDB_STORE = 'werte';
    let HAA_INDEXEDDB_DB = null;
    const HAA_INDEXEDDB_CACHE = new Map();
    let HAA_INDEXEDDB_STATUS = {
        zustand: 'wartet',
        kopiert: 0,
        geladen: 0,
        text: 'startet erst mit HASA'
    };
    let HAA_STAN_FALLBACK_LAEUFT = null;
    const STAN_START_DATENSTAND = '20260802';
    const STAN_RHYTHMUS_TAGE = 7;
    const TECHTREE_CACHE_MS = 24 * 60 * 60 * 1000;

    const HASA_ALARM_VORLAUF_SEKUNDEN = 2;
    const HASA_SYNC_INTERVALL_MS = 60000;

    const STANDARD_FAVORITEN = [
        'Erhöht Gebäudeausbaugeschwindigkeit',
        'Reduziert Gebäudepreise',
        'Ascension-Vervielfältigung'
    ];

    const STANDARD_SPALTEN = {
        stufe: true,
        letzte: true,
        kosten: true,
        invest: true
    };

    function verdopplung(max) {
        const a = [];
        let k = 1;
        for (let i = 0; i < max; i++) {
            a.push(k);
            k *= 2;
        }
        return a;
    }

    function skill(kategorie, kosten, max) {
        return { kategorie, kosten, max };
    }

    const K31 = verdopplung(31);

    const HASA_SKILLS = {
        // Produktion
        'Erhöht Gebäudeausbaugeschwindigkeit': skill('Produktion', K31, 31),
        'Erhöht Gebäudebauplätze': skill('Produktion', verdopplung(10), 10),
        'Erhöht Gewinn von Bauplatz durch Infrastruktur': skill('Produktion', K31, 31),
        'Erhöht die Größe des Mondbauplatzes': skill('Produktion', K31, 31),
        'Erhöht Schiffsbaugeschwindigkeit': skill('Produktion', K31, 31),
        'Erhöht Schiffsreparaturgeschwindigkeit': skill('Produktion', K31, 31),
        'Erhöht Waffenbaugeschwindigkeit': skill('Produktion', K31, 31),

        // Rohstoffe
        'Erhöhte Metallproduktion': skill('Rohstoffe', K31, 31),
        'Erhöhte Mineralproduktion': skill('Rohstoffe', K31, 31),
        'Erhöhte Treibstoffproduktion': skill('Rohstoffe', K31, 31),
        'Vergrößerte Metalllager': skill('Rohstoffe', K31, 31),
        'Vergrößerte Minerallager': skill('Rohstoffe', K31, 31),
        'Vergrößerte Treibstofflager': skill('Rohstoffe', K31, 31),
        'Erhöhte Bevölkerung': skill('Rohstoffe', K31, 31),
        'Erhöhte Energieproduktion': skill('Rohstoffe', K31, 31),
        'Reduziert Gebäudepreise': skill('Rohstoffe', K31, 31),
        'Reduziert Forschungskosten': skill('Rohstoffe', K31, 31),

        // Flotte
        'Senkt Treibstoffverbrauch der Schiffe': skill('Flotte', K31, 31),
        'Erhöht die interplanetare Geschwindigkeit der Schiffe': skill('Flotte', K31, 31),
        'Erhöht die Flottenkontrolle der Flaggschiffe': skill('Flotte', K31, 31),
        'Erhöht Rohstoffabbau durch Bergbauschiffe': skill('Flotte', K31, 31),
        'Erhöht den Laderaume der Schiffe': skill('Flotte', K31, 31),
        'Reduziert den Bedarf an Hyperraumkontrollzyklen der Schiffe': skill('Flotte', K31, 31),
        'Erhöht die Größe des Raumhafens': skill('Flotte', K31, 31),
        'Erhöht die Größe der Raumstation': skill('Flotte', K31, 31),
        'Erhöht die Größe des Flottenbunkers': skill('Flotte', K31, 31),

        // Gebäude
        'Grundausstattung des Heimatplaneten': skill('Gebäude', [1, 2, 4], 3),
        'Grundausstattung der Kolonien': skill('Gebäude', [1, 2], 2),

        // Imperium
        'Imperium Coloniale Supremum': skill('Imperium', [10, 100, 1000], 3),
        'Erhöhte Koloniekontrolle': skill('Imperium', [4, 16, 64, 256, 1024], 5),
       // 'Ascension-Vervielfältigung': skill('Imperium', [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192], 31),
        'Ascension-Vervielfältigung': skill('Imperium', K31, 31),

        'Panzerbrechende Maschinenkanonen': skill('Waffen', [1, 10, 100], 3),
        'Aktivkühlung von Maschinenkanonen': skill('Waffen', [1, 10, 100], 3),
        'Stickstoffkühlung von Protonenkanonen': skill('Waffen', [1, 10, 100], 3),
        'Magnetische Plasmaverdichtung': skill('Waffen', [1, 10, 100], 3),
        'Fokussierte Plasmafeldstabilisierung': skill('Waffen', [1, 10, 100], 3),
        'Resonanzmodulation von Ionenstrahlen': skill('Waffen', [1, 10, 100], 3),
        'Hochenergetische Ionisierung': skill('Waffen', [1, 10, 100], 3),

        // Perks
        'Alle Gebäude fertig stellen': skill('Perks', [1], 1),
        'Aktuelle Forschung fertig stellen': skill('Perks', [1], 1),
        'Alle Schiffe fertig stellen': skill('Perks', [1], 1),
        'Alle Verteidigungsanlagen fertig stellen': skill('Perks', [1], 1),
        'Alle Expeditionen abschließen': skill('Perks', [1], 1),
        'Alle Planetaren Hypersprünge abschließen': skill('Perks', [1], 1),
        'Alle Flotten kehren sofort zurück': skill('Perks', [1], 1),
        'Forschungssprung': skill('Perks', [25], 1),
        'Aggregatsverbesserung': skill('Perks', [25], 1),

        // Ereignisse
        'Reduziert Risiko von Alien Flotten': skill('Ereignisse', K31, 31),
        'Erhöht die Häufigkeit von Motivationsvideos': skill('Ereignisse', K31, 31),

        // Forschung
        'Grundausstattung an Forschungen': skill('Forschung', [10, 20, 40, 80, 160], 5)
    };


    // ===== [HASA-20] Hilfsfunktionen und Ascension-Daten =====
    function text(el) {
        return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    }

    function zahl(s) {
        if (!s || s === 'N/A') return null;
        s = String(s).replace(',', '.').replace(/[^\d.]/g, '');
        return s ? Number(s) : null;
    }

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    function summeBis(kosten, stufe) {
        if (!kosten || stufe <= 0) return 0;
        let s = 0;
        for (let i = 0; i < stufe && i < kosten.length; i++) {
            s += kosten[i];
        }
        return s;
    }

    function letzteAusDatenbank(name, stufe) {
        const db = HASA_SKILLS[name];
        if (!db || stufe <= 0) return null;
        return db.kosten[stufe - 1] ?? null;
    }

    function investAusDatenbank(name, stufe) {
        const db = HASA_SKILLS[name];
        if (!db) return null;
        return summeBis(db.kosten, stufe);
    }

    function leseAP() {
        for (const el of Array.from(document.querySelectorAll('p, div'))) {
            const m = text(el).match(/Du kannst\s+([\d.,]+)\s+Ascend-Punkte ausgeben/i);
            if (m) return zahl(m[1]);
        }
        return null;
    }

    function leseAPBeimNaechstenReset() {
        const seitenText = text(document.body);
        const muster = [
            /Beim Zurücksetzen werden\s+([\d.,]+)\s+Punkte verfügbar/i,
            /Beim Zuruecksetzen werden\s+([\d.,]+)\s+Punkte verfuegbar/i,
            /(?:nächsten|naechsten)\s+(?:Reset|Zurücksetzen)[^\d]{0,80}([\d.,]+)\s+(?:Ascend-?)?Punkte/i
        ];
        for (const regex of muster) {
            const m = seitenText.match(regex);
            if (m) return zahl(m[1]);
        }
        return null;
    }

    function leseAscensions() {
        const daten = [];
        const kats = Array.from(document.querySelectorAll('.AscAccCatHeadBox'));

        kats.forEach(catBox => {
            const kategorie = text(catBox.querySelector('.AscAccCatHead'));
            const content = catBox.nextElementSibling;
            if (!kategorie || !content) return;

            const rows = Array.from(content.querySelectorAll('tr.AscAccBldClsBody'));

            for (let i = 0; i < rows.length; i += 2) {
                const nameEl = rows[i].querySelector('.AscAccCategory');
                const row2 = rows[i + 1];
                if (!nameEl || !row2) continue;

                const werte = Array.from(row2.querySelectorAll('.AscAccFuncDescTextright')).map(text);
                const stufe = zahl(werte[0]);
                const kostenText = werte[1] || '';
                const kosten = zahl(kostenText);

                let name = text(nameEl);
                if (stufe !== null) {
                    name = name.replace(new RegExp('\\s+' + stufe + '$'), '');
                }

                daten.push({
                    kategorie,
                    name,
                    stufe,
                    kosten,
                    kostenText,
                    letzte: letzteAusDatenbank(name, stufe),
                    invest: investAusDatenbank(name, stufe),
                    meta: HASA_SKILLS[name] || null
                });
            }
        });

        return daten;
    }

    function ladeFavoriten(daten) {
        const gespeicherteFavoriten = laden(STORAGE_FAVORITEN, null);
        if (Array.isArray(gespeicherteFavoriten)) {
            return gespeicherteFavoriten;
        }

        return daten.filter(e => STANDARD_FAVORITEN.includes(e.name)).map(e => e.name);
    }

    function ladeSpalten() {
        const gespeicherteSpalten = laden(STORAGE_SPALTEN, null);
        if (gespeicherteSpalten && typeof gespeicherteSpalten === 'object' && !Array.isArray(gespeicherteSpalten)) {
            return Object.assign({}, STANDARD_SPALTEN, gespeicherteSpalten);
        }

        return Object.assign({}, STANDARD_SPALTEN);
    }


    // ===== [HASA-21] Lokale Datenbank, GM-Speicher und Migration =====
    function gmSpeicherVerfuegbar() {
        return typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
    }

    function hasaSpeicherName() {
        if (HAA_INDEXEDDB_STATUS.zustand === 'bereit') {
            return 'lokale DB aktiv · Tampermonkey als Rückfall';
        }
        return gmSpeicherVerfuegbar() ? 'Tampermonkey GM' : 'localStorage';
    }

    function hasaIndexedDbStatusText() {
        if (HAA_INDEXEDDB_STATUS.zustand === 'bereit') {
            let text = 'aktiv · Lesen und Schreiben';
            if (HAA_INDEXEDDB_STATUS.geladen > 0) {
                text += ' · ' + HAA_INDEXEDDB_STATUS.geladen + ' Bestände geladen';
            }
            if (HAA_INDEXEDDB_STATUS.kopiert > 0) {
                text += ' · ' + HAA_INDEXEDDB_STATUS.kopiert + ' neu übernommen';
            }
            return text;
        }
        if (HAA_INDEXEDDB_STATUS.zustand === 'fehler') return 'nicht verfügbar · bisheriger Speicher bleibt aktiv';
        if (HAA_INDEXEDDB_STATUS.zustand === 'startet') return 'wird vorbereitet';
        return HAA_INDEXEDDB_STATUS.text || 'wartet';
    }

    function baueHasaKopfStatuspunktHtml(scanStatus) {
        const farbe = scanStatus.state === 'red' ? '#ff5a5a' : '#62d862';
        const anmeldung = hasaAnmeldeProblemText()
            || (HAA_SERVER_AUTH.authenticated ? 'Bei HASA angemeldet' : 'Anmeldestatus wird geprüft');
        const text = esc([scanStatus.message, anmeldung].filter(Boolean).join(' · '));
        return '<span role="img" aria-label="' + text + '" title="' + text + '" '
            + 'style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + farbe
            + ';box-shadow:0 0 4px ' + farbe + ';vertical-align:middle;cursor:help;"></span>';
    }

    function baueHasaStatusHtml() {
        const dbBereit = HAA_INDEXEDDB_STATUS.zustand === 'bereit';
        const dbFarbe = dbBereit ? '#7CFF7C' : (HAA_INDEXEDDB_STATUS.zustand === 'fehler' ? '#FF9A7C' : '#FFD27C');
        let html = '';
        html += '<div class="haa-kopfstatus"><div class="haa-kopfstatus-text">';
        html += '<div>Version: <b style="color:#FFD27C;">' + esc(HASA_VERSION) + '</b></div>';
        html += '<div>Spielrunde: <b style="color:#7CFF7C;">' + esc(HASA_RUNDE) + '</b></div>';
        html += '<div>Speicher: <b style="color:' + (gmSpeicherVerfuegbar() ? '#7CFF7C' : '#FFD27C') + ';">' + esc(hasaSpeicherName()) + '</b></div>';
        html += '<div>Lokale DB: <b style="color:' + dbFarbe + ';">' + esc(hasaIndexedDbStatusText()) + '</b></div>';
        html += '<div style="font-size:10px;color:#777;">Build: ' + esc(HASA_BUILD_LABEL) + '</div>';
        html += '</div>' + baueNavigationHtml() + '</div>';
        return html;
    }

    function ladeHasaZiel() {
        const ziel = laden(STORAGE_ZIEL, null);
        if (ziel && typeof ziel === 'object' && !Array.isArray(ziel)) {
            return Object.assign({ typ: 'aktueller-bau', name: 'Aktueller Bau' }, ziel);
        }
        return { typ: 'aktueller-bau', name: 'Aktueller Bau' };
    }

    function speichereHasaZiel(typ) {
        speichern(STORAGE_ZIEL, {
            typ: typ || 'aktueller-bau',
            name: typ === 'cc' ? 'Koloniezentrum / Kolonialverwaltung' : 'Aktueller Bau',
            gespeichertAm: Date.now()
        });
    }

    function ladeVorlaufSekunden() {
        const wert = Number(laden(STORAGE_VORLAUF, 60));
        if (!Number.isFinite(wert) || wert < 0) {
            return 60;
        }
        return wert;
    }

    function speichereVorlaufSekunden(wert) {
        const sekunden = Number(wert);
        speichern(STORAGE_VORLAUF, Number.isFinite(sekunden) && sekunden >= 0 ? sekunden : 60);
    }

    function baueVorlaufOption(wert, label, aktuell) {
        return '<option value="' + esc(wert) + '" ' + (Number(aktuell) === Number(wert) ? 'selected' : '') + '>' + esc(label) + '</option>';
    }

    function baueZielUndVorlaufHtml() {
        const ziel = ladeHasaZiel();
        const vorlauf = ladeVorlaufSekunden();
        let html = '';
        html += '<div style="margin-top:6px;display:grid;grid-template-columns:90px 1fr;gap:4px;align-items:center;">';
        html += '<label for="haa-ziel-select" style="color:#ccc;">Ziel:</label>';
        html += '<select id="haa-ziel-select" style="width:100%;">';
        html += '<option value="aktueller-bau" ' + (ziel.typ === 'aktueller-bau' ? 'selected' : '') + '>aktueller Bau</option>';
        html += '<option value="cc" ' + (ziel.typ === 'cc' ? 'selected' : '') + '>Koloniezentrum / Kolonialverwaltung</option>';
        html += '</select>';
        html += '<label for="haa-vorlauf-select" style="color:#ccc;">Vorlauf:</label>';
        html += '<select id="haa-vorlauf-select" style="width:100%;">';
        html += baueVorlaufOption(0, 'aus', vorlauf);
        html += baueVorlaufOption(30, '30 Sekunden', vorlauf);
        html += baueVorlaufOption(60, '1 Minute', vorlauf);
        html += baueVorlaufOption(120, '2 Minuten', vorlauf);
        html += baueVorlaufOption(300, '5 Minuten', vorlauf);
        html += '</select>';
        html += '</div>';
        return html;
    }

    function verbindeZielUndVorlaufButtons(neuAufbauen) {
        const zielSelect = document.getElementById('haa-ziel-select');
        if (zielSelect) {
            zielSelect.onchange = function () {
                speichereHasaZiel(zielSelect.value);
                if (typeof neuAufbauen === 'function') {
                    neuAufbauen();
                }
            };
        }

        const vorlaufSelect = document.getElementById('haa-vorlauf-select');
        if (vorlaufSelect) {
            vorlaufSelect.onchange = function () {
                speichereVorlaufSekunden(vorlaufSelect.value);
                speichern(STORAGE_VORALARM_AUSGELOEST, '');
                HAA_VORALARM_AUSGELOEST_LAUF = '';
                if (typeof neuAufbauen === 'function') {
                    neuAufbauen();
                }
            };
        }
    }

    function hasaIndexedDbSchluessel() {
        return new Set([
            STORAGE_PRODUCTION_SAMPLES, STORAGE_PRODUCTION_TRACKER, STORAGE_ASFI_LISTE, STORAGE_EREIGNIS_REGISTER, STORAGE_GALASCAN_LETZTER_STAND, STORAGE_PRDR_BERICHTE, STORAGE_TECHTREE_GRAPH,
            STORAGE_TECHTREE_STATUS, STORAGE_TECHTREE_DEBUG,
            STORAGE_TECHTREE_SPIELSTAND, STORAGE_STAN_STAMMDATEN, STORAGE_STAN_ZIELKATALOG,
            STORAGE_STAN_VERSIONEN, STORAGE_STAN_STATUS, STORAGE_SEITENSCAN_STATUS
        ]);
    }

    function istHasaIndexedDbSchluessel(key) {
        return hasaIndexedDbSchluessel().has(key);
    }

    function oeffneHasaIndexedDb() {
        return new Promise(function (resolve, reject) {
            if (!window.indexedDB) {
                reject(new Error('IndexedDB wird von diesem Browser nicht angeboten.'));
                return;
            }
            const anfrage = window.indexedDB.open(HASA_INDEXEDDB_NAME, HASA_INDEXEDDB_VERSION);
            anfrage.onupgradeneeded = function () {
                const db = anfrage.result;
                if (!db.objectStoreNames.contains(HASA_INDEXEDDB_STORE)) {
                    db.createObjectStore(HASA_INDEXEDDB_STORE, { keyPath: 'key' });
                }
            };
            anfrage.onsuccess = function () { resolve(anfrage.result); };
            anfrage.onerror = function () { reject(anfrage.error || new Error('Lokale HASA-Datenbank konnte nicht geöffnet werden.')); };
            anfrage.onblocked = function () { reject(new Error('Lokale HASA-Datenbank ist durch ein anderes Fenster blockiert.')); };
        });
    }

    function leseHasaIndexedDbWert(db, key) {
        return new Promise(function (resolve, reject) {
            const anfrage = db.transaction(HASA_INDEXEDDB_STORE, 'readonly').objectStore(HASA_INDEXEDDB_STORE).get(key);
            anfrage.onsuccess = function () { resolve(anfrage.result || null); };
            anfrage.onerror = function () { reject(anfrage.error || new Error('Lokaler Datensatz konnte nicht gelesen werden.')); };
        });
    }

    function schreibeHasaIndexedDbWert(db, key, wert) {
        return new Promise(function (resolve, reject) {
            const transaktion = db.transaction(HASA_INDEXEDDB_STORE, 'readwrite');
            transaktion.objectStore(HASA_INDEXEDDB_STORE).put({ key: key, wert: wert, aktualisiertAm: Date.now() });
            transaktion.oncomplete = function () { resolve(); };
            transaktion.onerror = function () { reject(transaktion.error || new Error('Lokaler Datensatz konnte nicht gespeichert werden.')); };
            transaktion.onabort = function () { reject(transaktion.error || new Error('Lokales Speichern wurde abgebrochen.')); };
        });
    }

    function speichernKlassisch(key, wert) {
        try {
            if (gmSpeicherVerfuegbar()) {
                GM_setValue(key, wert);
                return;
            }
        } catch (e) {
            console.warn('HASA GM-Speicher fehlgeschlagen, nutze localStorage:', e);
        }
        localStorage.setItem(key, JSON.stringify(wert));
    }

    function ladenKlassisch(key, fallback) {
        try {
            if (gmSpeicherVerfuegbar()) {
                const wert = GM_getValue(key, undefined);
                if (wert !== undefined && wert !== null && wert !== '') return wert;
            }
        } catch (e) {
            console.warn('HASA GM-Lesen fehlgeschlagen, nutze localStorage:', e);
        }
        try {
            const s = localStorage.getItem(key);
            if (s === null || s === undefined || s === '') return fallback;
            return JSON.parse(s);
        } catch (e) {
            return fallback;
        }
    }

    function speichern(key, wert) {
        if (HAA_PLAN_LESEKONTEXT) HAA_PLAN_LESEKONTEXT.reads.delete(key);
        if (!istHasaIndexedDbSchluessel(key)) {
            speichernKlassisch(key, wert);
            return;
        }

        if ([STORAGE_PRODUCTION_SAMPLES, STORAGE_PRODUCTION_TRACKER, STORAGE_ASFI_LISTE, STORAGE_EREIGNIS_REGISTER, STORAGE_STAN_STAMMDATEN, STORAGE_STAN_VERSIONEN, STORAGE_STAN_ZIELKATALOG].includes(key)) {
            speichernKlassisch(key, wert);
        }

        if (HAA_INDEXEDDB_DB && HAA_INDEXEDDB_STATUS.zustand === 'bereit') {
            HAA_INDEXEDDB_CACHE.set(key, wert);
            schreibeHasaIndexedDbWert(HAA_INDEXEDDB_DB, key, wert).catch(function (fehler) {
                console.warn('HASA IndexedDB-Speichern fehlgeschlagen; sichere im Rückfallspeicher:', fehler);
                speichernKlassisch(key, wert);
            });
            return;
        }

        // Vor der Initialisierung oder bei einem DB-Fehler bleibt der alte Speicher sicher aktiv.
        speichernKlassisch(key, wert);
    }

    let HAA_PLAN_LESEKONTEXT = null;
    function laden(key, fallback) {
        if (!HAA_PLAN_LESEKONTEXT) return ladeHasaWertOhnePlanCache(key, fallback);
        if (!HAA_PLAN_LESEKONTEXT.reads.has(key)) {
            HAA_PLAN_LESEKONTEXT.reads.set(key, ladeHasaWertOhnePlanCache(key, undefined));
        }
        const value = HAA_PLAN_LESEKONTEXT.reads.get(key);
        return value === undefined || value === null || value === '' ? fallback : value;
    }
    function ladeHasaWertOhnePlanCache(key, fallback) {
        if (istHasaIndexedDbSchluessel(key)
            && HAA_INDEXEDDB_STATUS.zustand === 'bereit'
            && HAA_INDEXEDDB_CACHE.has(key)) {
            const wert = HAA_INDEXEDDB_CACHE.get(key);
            if (wert !== undefined && wert !== null && wert !== '') {
                return wert;
            }
            return fallback;
        }

        return ladenKlassisch(key, fallback);
    }

    async function initialisiereHasaIndexedDb() {
        HAA_INDEXEDDB_STATUS = {
            zustand: 'startet',
            kopiert: 0,
            geladen: 0,
            text: 'wird vorbereitet'
        };
        HAA_INDEXEDDB_CACHE.clear();

        try {
            const db = await oeffneHasaIndexedDb();
            HAA_INDEXEDDB_DB = db;
            let kopiert = 0;
            let geladen = 0;

            for (const key of hasaIndexedDbSchluessel()) {
                const vorhanden = await leseHasaIndexedDbWert(db, key);
                if (key === STORAGE_PRODUCTION_SAMPLES || key === STORAGE_PRODUCTION_TRACKER) {
                    const a=vorhanden && vorhanden.wert, b=ladenKlassisch(key,key===STORAGE_PRODUCTION_SAMPLES?[]:{});
                    let value;
                    if(key===STORAGE_PRODUCTION_SAMPLES){
                        const map=new Map();[a,b].forEach(function(list){(Array.isArray(list)?list:[]).forEach(function(row){
                            if(!row || !row.id)return;const old=map.get(row.id);if(!old || row.serverStoredAt)map.set(row.id,row);
                        });});value=Array.from(map.values());
                    }else{
                        value={};[a,b].forEach(function(obj){if(!obj || typeof obj!=='object' || Array.isArray(obj))return;
                            Object.keys(obj).forEach(function(k){if(!value[k] || String(obj[k].updatedAt||'')>String(value[k].updatedAt||''))value[k]=obj[k];});});
                    }
                    await schreibeHasaIndexedDbWert(db,key,value);HAA_INDEXEDDB_CACHE.set(key,value);geladen+=1;continue;
                }
                if (key === STORAGE_ASFI_LISTE) {
                    const rows = vereinigeHasaAsfiListen(vorhanden && vorhanden.wert, ladenKlassisch(key, []));
                    await schreibeHasaIndexedDbWert(db, key, rows);
                    HAA_INDEXEDDB_CACHE.set(key, rows); geladen += 1; continue;
                }
                if (key === STORAGE_EREIGNIS_REGISTER) {
                    const register = vereinigeHasaEreignisRegister(vorhanden && vorhanden.wert,
                        ladenKlassisch(key, []));
                    await schreibeHasaIndexedDbWert(db, key, register);
                    HAA_INDEXEDDB_CACHE.set(key, register);
                    geladen += 1;
                    continue;
                }

                if (vorhanden !== null
                    && Object.prototype.hasOwnProperty.call(vorhanden, 'wert')) {
                    HAA_INDEXEDDB_CACHE.set(key, vorhanden.wert);
                    geladen += 1;
                    continue;
                }

                const alterWert = ladenKlassisch(key, undefined);
                if (alterWert === undefined || alterWert === null || alterWert === '') {
                    continue;
                }

                await schreibeHasaIndexedDbWert(db, key, alterWert);
                HAA_INDEXEDDB_CACHE.set(key, alterWert);
                kopiert += 1;
                geladen += 1;
            }

            HAA_INDEXEDDB_STATUS = {
                zustand: 'bereit',
                kopiert: kopiert,
                geladen: geladen,
                text: 'IndexedDB ist aktive Datenquelle'
            };
        } catch (fehler) {
            HAA_INDEXEDDB_DB = null;
            HAA_INDEXEDDB_CACHE.clear();
            HAA_INDEXEDDB_STATUS = {
                zustand: 'fehler',
                kopiert: 0,
                geladen: 0,
                text: fehler && fehler.message ? fehler.message : 'unbekannter Fehler'
            };
            console.warn('HASA lokale IndexedDB konnte nicht gestartet werden. Der bisherige Speicher bleibt vollständig aktiv:', fehler);
        }
    }


    // ===== [HASA-22] Fensterposition, Größenänderung und Grundbox =====
    function istZu() {
        return laden(STORAGE_ZU, '0') === '1';
    }

    function setZu(zu) {
        speichern(STORAGE_ZU, zu ? '1' : '0');
    }

    function px(wert) {
        return Math.round(Number(wert)) + 'px';
    }

    function findeHorizonSpielLayout() {
        const divs = Array.from(document.querySelectorAll('div'));

        return divs.find(function (el) {
            const style = el.getAttribute('style') || '';
            return /left:\s*128px/i.test(style)
                && /top:\s*0px/i.test(style)
                && /right:\s*0px/i.test(style);
        }) || null;
    }

    function rechteckGueltig(r) {
        return r
            && Number.isFinite(r.left)
            && Number.isFinite(r.top)
            && Number.isFinite(r.width)
            && Number.isFinite(r.height)
            && r.width > 0
            && r.height > 0;
    }

    function findeBuddiesAnker() {
        const elemente = Array.from(document.querySelectorAll('a, div, td, span, nobr, font'));
        const kandidaten = [];

        for (const el of elemente) {
            if (!/Buddies\s*:/i.test(text(el))) {
                continue;
            }

            let kandidat = el;
            for (let i = 0; i < 5 && kandidat; i++) {
                const r = kandidat.getBoundingClientRect();
                if (rechteckGueltig(r)
                        && r.width >= 120
                        && r.height >= 18
                        && r.left >= HASA_POSITION.BUDDIES_MIN_LINKS
                        && r.top >= 0
                        && r.top <= HASA_POSITION.BUDDIES_MAX_OBEN) {
                    kandidaten.push({ el: kandidat, rect: r });
                }
                kandidat = kandidat.parentElement;
            }
        }

        if (!kandidaten.length) {
            return null;
        }

        kandidaten.sort(function (a, b) {
            // Oberste plausible Buddies-Leiste im rechten Kopfbereich.
            return a.rect.top - b.rect.top;
        });

        return kandidaten[0].el;
    }

    function findeNachrichtenFensterAnker() {
        const elemente = Array.from(document.querySelectorAll('div, table, tr, td, input, textarea, button'));
        const kandidaten = [];
        const minTop = window.innerHeight * HASA_POSITION.CHAT_MIN_OBEN_ANTEIL;

        for (const el of elemente) {
            const t = text(el);
            if (!t) {
                continue;
            }

            const istChat = /An\s+Allianz\s+senden/i.test(t)
                || /\[\d{2}:\d{2}\]/.test(t);

            if (!istChat) {
                continue;
            }

            let kandidat = el;
            for (let i = 0; i < 7 && kandidat; i++) {
                const r = kandidat.getBoundingClientRect();
                if (rechteckGueltig(r)
                        && r.width >= HASA_POSITION.CHAT_MIN_BREITE
                        && r.left >= HASA_POSITION.CHAT_MIN_LINKS
                        && r.top >= minTop) {
                    kandidaten.push({ el: kandidat, rect: r });
                }
                kandidat = kandidat.parentElement;
            }
        }

        if (!kandidaten.length) {
            return null;
        }

        kandidaten.sort(function (a, b) {
            // Möglichst das große, untere Nachrichtenfenster nehmen,
            // aber keine Mini-Boxen aus dem Kopfbereich.
            if (Math.abs(b.rect.top - a.rect.top) > 8) {
                return b.rect.top - a.rect.top;
            }
            return b.rect.width - a.rect.width;
        });

        return kandidaten[0].el;
    }

    function ermittleSpielLinks() {
        const layout = findeHorizonSpielLayout();
        if (layout) {
            const r = layout.getBoundingClientRect();
            if (Number.isFinite(r.left) && r.left > 0) {
                return r.left;
            }
        }

        return HASA_POSITION.SPIEL_LINKS_X;
    }

    function ermittleBoxLinks(box) {
        const chat = findeNachrichtenFensterAnker();
        if (chat) {
            const r = chat.getBoundingClientRect();
            if (rechteckGueltig(r)) {
                return r.left + HASA_POSITION.ANKER_X_OFFSET;
            }
        }

        // Fallback, wenn die Chat-/Nachrichtenbox im aktuellen Fenster nicht sichtbar ist.
        if (HASA_POSITION.CHAT_LINKS_FALLBACK !== null && HASA_POSITION.CHAT_LINKS_FALLBACK !== undefined) {
            return HASA_POSITION.CHAT_LINKS_FALLBACK + HASA_POSITION.ANKER_X_OFFSET;
        }

        const basisLinks = ermittleSpielLinks();
        const links = basisLinks + HASA_POSITION.SPIEL_BREITE_X + HASA_POSITION.BOX_X_OFFSET;

        if (!box || !box.offsetWidth) {
            return links;
        }

        const maxLinks = window.innerWidth - box.offsetWidth - HASA_POSITION.RAND_RECHTS_MIN;
        if (Number.isFinite(maxLinks) && maxLinks > 0) {
            return Math.min(links, maxLinks);
        }

        return links;
    }

    function ermittleBoxOben() {
        const buddies = findeBuddiesAnker();
        if (buddies) {
            const r = buddies.getBoundingClientRect();
            if (rechteckGueltig(r)) {
                return r.top + HASA_POSITION.ANKER_Y_OFFSET;
            }
        }

        if (HASA_POSITION.BUDDIES_Y_FALLBACK !== null && HASA_POSITION.BUDDIES_Y_FALLBACK !== undefined) {
            return HASA_POSITION.BUDDIES_Y_FALLBACK + HASA_POSITION.ANKER_Y_OFFSET;
        }

        return HASA_POSITION.BOX_OBEN_Y + HASA_POSITION.BOX_Y_OFFSET;
    }

    function passeHasaFensterAnViewportAn(box) {
        if (!box) return;
        const breite = Math.max(1, window.innerWidth - 16);
        const hoehe = Math.max(1, window.innerHeight - 16);
        box.style.minWidth = Math.min(260, breite) + 'px';
        box.style.maxWidth = breite + 'px';
        box.style.maxHeight = hoehe + 'px';
    }

    function setzeBoxPosition(box, links, oben) {
        // Auch Erststart und Spielanker durchlaufen dieselbe Sichtbarkeitsgrenze.
        passeHasaFensterAnViewportAn(box);
        const begrenzt = begrenzeFensterPosition(
            box,
            Number.isFinite(links) ? links : 8,
            Number.isFinite(oben) ? oben : 8
        );
        box.style.left = px(begrenzt.left);
        box.style.top = px(begrenzt.top);
    }

    function halteHasaFensterSichtbar() {
        const box = document.getElementById('haa-box');
        if (!box) return;
        const r = box.getBoundingClientRect();
        setzeBoxPosition(box, r.left, r.top);
    }

    function ladeGespeicherteFensterPosition() {
        const pos = laden(STORAGE_FENSTER_POSITION, null);
        if (!pos) {
            return null;
        }

        const links = Number(pos.left);
        const oben = Number(pos.top);

        if (!Number.isFinite(links) || !Number.isFinite(oben)) {
            return null;
        }

        return { left: links, top: oben };
    }

    function speichereFensterPosition(box) {
        if (!box) {
            return;
        }

        const r = box.getBoundingClientRect();
        speichern(STORAGE_FENSTER_POSITION, {
            left: Math.round(r.left),
            top: Math.round(r.top),
            gespeichertAm: Date.now()
        });
    }

    function ladeGespeicherteFensterGroesse() {
        const groesse = laden(STORAGE_FENSTER_GROESSE, null);
        if (!groesse) return null;

        const breite = Number(groesse.width);
        const hoehe = Number(groesse.height);
        if (!Number.isFinite(breite) || !Number.isFinite(hoehe)) return null;

        return { width: breite, height: hoehe };
    }

    function speichereFensterGroesse(box) {
        if (!box) return;
        const r = box.getBoundingClientRect();
        speichern(STORAGE_FENSTER_GROESSE, {
            width: Math.round(r.width),
            height: Math.round(r.height),
            gespeichertAm: Date.now()
        });
    }

    function begrenzeFensterPosition(box, links, oben) {
        const rand = 8;
        const breite = box && box.offsetWidth ? box.offsetWidth : 380;
        const hoehe = box && box.offsetHeight ? box.offsetHeight : 120;
        const maxLinks = Math.max(rand, window.innerWidth - breite - rand);
        const maxOben = Math.max(rand, window.innerHeight - hoehe - rand);

        return {
            left: Math.min(Math.max(rand, links), maxLinks),
            top: Math.min(Math.max(rand, oben), maxOben)
        };
    }


    function snappeFensterPosition(box, links, oben, eventObj) {
        if (eventObj && eventObj.shiftKey) {
            return { left: links, top: oben };
        }

        const abstand = HASA_POSITION.SNAP_ABSTAND || 18;
        const rand = 8;
        const breite = box && box.offsetWidth ? box.offsetWidth : 380;
        const hoehe = box && box.offsetHeight ? box.offsetHeight : 120;
        let neuLinks = links;
        let neuOben = oben;

        const rechterRand = window.innerWidth - breite - rand;
        const untererRand = window.innerHeight - hoehe - rand;

        if (Math.abs(neuLinks - rand) <= abstand) {
            neuLinks = rand;
        }
        if (Math.abs(neuLinks - rechterRand) <= abstand) {
            neuLinks = rechterRand;
        }
        if (Math.abs(neuOben - rand) <= abstand) {
            neuOben = rand;
        }
        if (Math.abs(neuOben - untererRand) <= abstand) {
            neuOben = untererRand;
        }

        const buddies = findeBuddiesAnker();
        if (buddies) {
            const r = buddies.getBoundingClientRect();
            if (rechteckGueltig(r) && Math.abs(neuOben - r.top) <= abstand) {
                neuOben = r.top;
            }
        }

        const chat = findeNachrichtenFensterAnker();
        if (chat) {
            const r = chat.getBoundingClientRect();
            if (rechteckGueltig(r)) {
                if (Math.abs(neuLinks - r.left) <= abstand) {
                    neuLinks = r.left;
                }
                if (Math.abs(neuOben - r.top) <= abstand) {
                    neuOben = r.top;
                }
            }
        }

        return { left: neuLinks, top: neuOben };
    }

    function positioniereBox(box) {
        const gespeichert = ladeGespeicherteFensterPosition();

        if (gespeichert) {
            const begrenzt = begrenzeFensterPosition(box, gespeichert.left, gespeichert.top);
            setzeBoxPosition(box, begrenzt.left, begrenzt.top);
            return;
        }

        setzeBoxPosition(
            box,
            ermittleBoxLinks(box),
            ermittleBoxOben()
        );
    }

    function istDragSperrElement(el) {
        return !!(el && el.closest && el.closest('button, input, textarea, select, option, a, label, .haa-resize-griff'));
    }

    function starteHasaDrag(e) {
        if (e.button !== 0 || istDragSperrElement(e.target)) {
            return;
        }

        const box = document.getElementById('haa-box');
        if (!box) {
            return;
        }

        if (e.currentTarget !== box || !box.isConnected) return;
        beendeHasaFensterInteraktion();
        const r = box.getBoundingClientRect();
        HAA_DRAG_AKTIV = true;
        HAA_DRAG_BOX = box;
        HAA_DRAG_START_X = e.clientX;
        HAA_DRAG_START_Y = e.clientY;
        HAA_DRAG_BOX_X = r.left;
        HAA_DRAG_BOX_Y = r.top;

        box.style.cursor = 'grabbing';
        box.style.userSelect = 'none';
        e.preventDefault();
    }

    function bewegeHasaDrag(e) {
        if (!HAA_DRAG_AKTIV || !HAA_DRAG_BOX) {
            return;
        }

        if (!(e.buttons & 1) || !HAA_DRAG_BOX.isConnected
                || document.getElementById('haa-box') !== HAA_DRAG_BOX) {
            beendeHasaDrag();
            return;
        }

        const links = HAA_DRAG_BOX_X + (e.clientX - HAA_DRAG_START_X);
        const oben = HAA_DRAG_BOX_Y + (e.clientY - HAA_DRAG_START_Y);
        const geschnappt = snappeFensterPosition(HAA_DRAG_BOX, links, oben, e);
        const begrenzt = begrenzeFensterPosition(HAA_DRAG_BOX, geschnappt.left, geschnappt.top);

        setzeBoxPosition(HAA_DRAG_BOX, begrenzt.left, begrenzt.top);
        e.preventDefault();
    }

    function beendeHasaDrag() {
        const box = HAA_DRAG_BOX;
        HAA_DRAG_AKTIV = false;
        HAA_DRAG_BOX = null;
        if (!box) return;
        box.style.cursor = 'move';
        box.style.userSelect = '';
        if (box.isConnected && document.getElementById('haa-box') === box) {
            speichereFensterPosition(box);
        }
    }

    function aktiviereHasaDrag(box) {
        if (!box || box.dataset.hasaDrag === '1') {
            return;
        }

        box.dataset.hasaDrag = '1';
        box.removeAttribute('title');
        box.style.cursor = 'move';
        box.addEventListener('mousedown', starteHasaDrag);
    }

    function starteHasaResize(e) {
        if (e.button !== 0) return;
        const griff = e.currentTarget;
        const box = document.getElementById('haa-box');
        if (!griff || !box || !griff.isConnected || griff.closest('#haa-box') !== box) return;
        beendeHasaFensterInteraktion();

        const r = box.getBoundingClientRect();
        HAA_RESIZE_AKTIV = true;
        HAA_RESIZE_BOX = box;
        HAA_RESIZE_RICHTUNG = griff.dataset.richtung || 'se';
        HAA_RESIZE_START_X = e.clientX;
        HAA_RESIZE_START_Y = e.clientY;
        HAA_RESIZE_START_RECT = { left: r.left, top: r.top, width: r.width, height: r.height };
        box.style.userSelect = 'none';
        e.preventDefault();
        e.stopPropagation();
    }

    function bewegeHasaResize(e) {
        if (!HAA_RESIZE_AKTIV || !HAA_RESIZE_BOX || !HAA_RESIZE_START_RECT) return;

        if (!(e.buttons & 1) || !HAA_RESIZE_BOX.isConnected
                || document.getElementById('haa-box') !== HAA_RESIZE_BOX) {
            beendeHasaResize();
            return;
        }

        const richtung = HAA_RESIZE_RICHTUNG;
        const dx = e.clientX - HAA_RESIZE_START_X;
        const dy = e.clientY - HAA_RESIZE_START_Y;
        const rand = 8;
        const minBreite = 260;
        const minHoehe = 220;
        let links = HAA_RESIZE_START_RECT.left;
        let oben = HAA_RESIZE_START_RECT.top;
        let breite = HAA_RESIZE_START_RECT.width;
        let hoehe = HAA_RESIZE_START_RECT.height;

        if (richtung.includes('e')) breite += dx;
        if (richtung.includes('s')) hoehe += dy;
        if (richtung.includes('w')) {
            breite -= dx;
            links += dx;
        }
        if (richtung.includes('n')) {
            hoehe -= dy;
            oben += dy;
        }

        if (breite < minBreite) {
            if (richtung.includes('w')) links -= minBreite - breite;
            breite = minBreite;
        }
        if (hoehe < minHoehe) {
            if (richtung.includes('n')) oben -= minHoehe - hoehe;
            hoehe = minHoehe;
        }

        links = Math.max(rand, links);
        oben = Math.max(rand, oben);
        breite = Math.min(breite, window.innerWidth - links - rand);
        hoehe = Math.min(hoehe, window.innerHeight - oben - rand);

        HAA_RESIZE_BOX.style.left = px(links);
        HAA_RESIZE_BOX.style.top = px(oben);
        HAA_RESIZE_BOX.style.width = px(Math.max(minBreite, breite));
        HAA_RESIZE_BOX.style.height = px(Math.max(minHoehe, hoehe));
        aktualisiereInnenhoehe(HAA_RESIZE_BOX);
        e.preventDefault();
    }

    function beendeHasaResize() {
        const box = HAA_RESIZE_BOX;
        HAA_RESIZE_AKTIV = false;
        HAA_RESIZE_BOX = null;
        HAA_RESIZE_START_RECT = null;
        if (!box) return;
        box.style.userSelect = '';
        if (box.isConnected && document.getElementById('haa-box') === box) {
            speichereFensterPosition(box);
            speichereFensterGroesse(box);
        }
    }

    function beendeHasaFensterInteraktion() {
        beendeHasaDrag();
        beendeHasaResize();
    }

    function aktiviereHasaResize(box) {
        if (typeof HAA_UI_BOX_ZU !== 'undefined' && HAA_UI_BOX_ZU) return;
        if (!box || box.dataset.hasaResize === '1') return;
        box.dataset.hasaResize = '1';

        const kanten = {
            n: 'top:0;left:12px;right:12px;height:8px;cursor:n-resize;',
            s: 'bottom:0;left:12px;right:12px;height:8px;cursor:s-resize;',
            e: 'right:0;top:12px;bottom:12px;width:8px;cursor:e-resize;',
            w: 'left:0;top:12px;bottom:12px;width:8px;cursor:w-resize;',
            ne: 'right:0;top:0;width:14px;height:14px;cursor:ne-resize;',
            nw: 'left:0;top:0;width:14px;height:14px;cursor:nw-resize;',
            se: 'right:0;bottom:0;width:14px;height:14px;cursor:se-resize;',
            sw: 'left:0;bottom:0;width:14px;height:14px;cursor:sw-resize;'
        };

        Object.keys(kanten).forEach(function (richtung) {
            const griff = document.createElement('div');
            griff.className = 'haa-resize-griff';
            griff.dataset.richtung = richtung;
            griff.title = 'HASA-Fenstergröße ändern';
            griff.style.cssText = 'position:absolute;z-index:1001;' + kanten[richtung];
            griff.addEventListener('mousedown', starteHasaResize);
            box.appendChild(griff);
        });
    }

    document.addEventListener('mousemove', bewegeHasaDrag);
    document.addEventListener('mouseup', beendeHasaFensterInteraktion, true);
    document.addEventListener('mousemove', bewegeHasaResize);
    // Auch außerhalb des Dokuments verlorene Freigaben sicher beenden.
    window.addEventListener('blur', beendeHasaFensterInteraktion);
    window.addEventListener('pagehide', beendeHasaFensterInteraktion);
    document.addEventListener('mouseleave', beendeHasaFensterInteraktion);
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') beendeHasaFensterInteraktion();
    });
    window.addEventListener('resize', function () {
        const box = document.getElementById('haa-box');
        if (!box) return;
        const r = box.getBoundingClientRect();
        box.style.height = Math.min(r.height, window.innerHeight - 16) + 'px';
        const pos = begrenzeFensterPosition(box, r.left, r.top);
        setzeBoxPosition(box, pos.left, pos.top);
        aktualisiereInnenhoehe(box);
    }, { passive: true });

    function grundBox() {
        beendeHasaFensterInteraktion();
        const alt = document.getElementById('haa-box');
        if (alt) alt.remove();

        let breitenStil = document.getElementById('haa-feste-breite-stil');
        if (!breitenStil) {
            breitenStil = document.createElement('style');
            breitenStil.id = 'haa-feste-breite-stil';
            breitenStil.textContent = ''
                + '#haa-box,#haa-box *{box-sizing:border-box;}'
                + '#haa-box{contain:inline-size;}'
                + '#haa-box>*{min-width:0;max-width:100%;}'
                + '#haa-box .haa-kopfstatus{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;'
                + 'column-gap:8px;flex:none;margin-top:8px;border-top:1px solid #777;padding-top:5px;}'
                + '#haa-box .haa-kopfstatus-text{min-width:0;overflow-wrap:anywhere;font-size:11px;color:#aaa;line-height:1.35;}'
                + '#haa-box .haa-direktlinks{display:grid;grid-template-columns:repeat(2,27px);gap:3px;'
                + 'padding-inline-start:8px;border-inline-start:1px solid #6b6259;}'
                + '#haa-box .haa-direktlinks a{display:grid;place-items:center;min-height:27px;border:1px solid #71675b;'
                + 'border-radius:3px;background:#302a23;text-decoration:none;font-size:16px;line-height:1;}'
                + '#haa-box .haa-direktlinks a:hover,#haa-box .haa-direktlinks a[aria-current="page"]{border-color:#ffd27c;background:#453b2b;}'
                + '#haa-box .haa-direktlinks a:focus-visible{outline:2px solid #ffd27c;outline-offset:1px;}'
                + '#haa-box details.haa-accordion{min-width:0;max-width:100%;overflow:hidden;}'
                + '#haa-box details.haa-accordion>summary{min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere;}'
                + '#haa-box .haa-bereich-inhalt{width:100%;min-width:0;max-width:100%;overflow-x:auto;overflow-wrap:anywhere;word-break:break-word;}'
                + '#haa-box .haa-bereich-inhalt table{max-width:none;}'
                + '#haa-box button,#haa-box input,#haa-box select,#haa-box textarea{max-width:100%;}'
                + '#haa-box>div:first-child{min-width:0;max-width:100%;flex-wrap:wrap;}';
            document.head.appendChild(breitenStil);
        }

        const box = document.createElement('div');
        box.id = 'haa-box';
        box.style.position = 'fixed';
        box.style.zIndex = '999999';
        box.style.background = '#211d18';
        box.style.color = '#ffffff';
        box.style.border = '2px solid #b89b5e';
        box.style.padding = '8px';
        box.style.fontFamily = 'Arial, sans-serif';
        box.style.fontSize = '13px';
// HASA 1.1: kleine Displays behalten die normale Schriftgröße.
// Bei Platzmangel wird innerhalb von HASA horizontal gescrollt.
box.style.minWidth = '260px';
box.style.minHeight = HAA_UI_BOX_ZU ? '0' : '220px';
box.style.width = '760px';
box.style.maxWidth = 'calc(100vw - 24px)';
box.style.maxHeight = 'calc(100vh - 16px)';
box.style.overflow = 'hidden';
box.style.display = 'flex';
box.style.flexDirection = 'column';
box.style.boxSizing = 'border-box';
box.style.contain = 'inline-size';
        box.style.boxShadow = '0 0 8px #000';
        box.style.borderRadius = '3px';
document.body.appendChild(box);
const basisLinks = ermittleBoxLinks(null);
const verfuegbar = Math.max(260, window.innerWidth - basisLinks - HASA_POSITION.RAND_RECHTS_MIN);
box.style.width = Math.min(760, verfuegbar) + 'px';
box.style.maxWidth = verfuegbar + 'px';
const gespeicherteGroesse = ladeGespeicherteFensterGroesse();
const standardHoehe = Math.min(760, Math.max(360, window.innerHeight - 32));
box.style.height = HAA_UI_BOX_ZU
    ? 'auto'
    : Math.min(
        gespeicherteGroesse ? gespeicherteGroesse.height : standardHoehe,
        window.innerHeight - 16
    ) + 'px';
if (gespeicherteGroesse) {
    box.style.width = Math.min(Math.max(260, gespeicherteGroesse.width), verfuegbar) + 'px';
}
positioniereBox(box);
aktiviereHasaDrag(box);
return box;
    }


    // ===== [HASA-23] Ascension-Analyse und Horizon-Direktnavigation =====
    function baueBauzeitAnalyse(daten) {
        const speed = daten.find(e => e.name === 'Erhöht Gebäudeausbaugeschwindigkeit');
        const preis = daten.find(e => e.name === 'Reduziert Gebäudepreise');

        if (!speed || !preis) return '';

        const stSpeed = speed.stufe || 0;
        const stPreis = preis.stufe || 0;

        const speedFaktor = Math.pow(1.30, stSpeed);
        const kostenFaktor = Math.pow(0.80, stPreis);
        const bauzeitFaktor = kostenFaktor / speedFaktor;

        const prozent = bauzeitFaktor * 100;
        const ersparnis = 100 - prozent;

        return ''
            + '<div style="margin-top:8px;border-top:1px solid #777;padding-top:6px;">'
            + '<div style="color:#FFD27C;font-weight:bold;">🏗 Bauzeit</div>'
            + '<div>Speed St. ' + esc(stSpeed) + ' → ×' + speedFaktor.toFixed(3) + '</div>'
            + '<div>Preis St. ' + esc(stPreis) + ' → ×' + kostenFaktor.toFixed(3) + '</div>'
            + '<div><b>' + prozent.toFixed(1) + '% der Grundbauzeit</b></div>'
            + '<div>verkürzt um ca. ' + ersparnis.toFixed(1) + '%</div>'
            + '</div>';
    }


    function berechneInvestGesamt(daten) {
        let summe = 0;
        let unbekannt = 0;

        daten.forEach(e => {
            if (typeof e.invest === 'number') {
                summe += e.invest;
            } else if ((e.stufe || 0) > 0) {
                unbekannt++;
            }
        });

        return { summe, unbekannt };
    }

    function formatZahl(n) {
        if (n === null || n === undefined || Number.isNaN(n)) return '?';
        return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
    }

    function erstelleAscensionStatus(daten, ap, apNaechsterReset) {
        const inv = berechneInvestGesamt(daten);
        return {
            apFrei: ap,
            apNaechsterReset: apNaechsterReset,
            apInvestiert: inv.summe,
            apGesamt: ap !== null ? inv.summe + ap : null,
            unbekannt: inv.unbekannt,
            skills: Array.isArray(daten) ? daten.map(function (e) {
                return {
                    kategorie: e.kategorie,
                    name: e.name,
                    stufe: e.stufe,
                    kosten: e.kosten,
                    kostenText: e.kostenText,
                    letzte: e.letzte,
                    invest: e.invest
                };
            }) : [],
            zuletztGesehen: Date.now()
        };
    }

    function speichereAscensionStatus(status) {
        if (!status) {
            return;
        }

        speichern(STORAGE_ASCENSION_STATUS, status);
    }

    function ladeAscensionStatus() {
        return laden(STORAGE_ASCENSION_STATUS, null);
    }

    function hatAscensionPunkte(status) {
        if (!status) return false;
        return [status.apFrei, status.apInvestiert, status.apGesamt]
            .some(function (wert) { return Number.isFinite(wert) && wert > 0; })
            || (Array.isArray(status.skills) && status.skills.some(function (skill) {
                return Number.isFinite(skill.stufe) && skill.stufe > 0;
            }));
    }

    function bauePlanungsstandResetHtml() {
        return '<div style="margin-top:12px;padding-top:8px;border-top:1px solid #555;">'
            + '<p style="font-size:12px;color:#bbb;">Nach einem Aufstieg oder zur Korrektur falscher Ist-Stufen: bisherige Gebäude- und Forschungsstände in HASA ersetzen. Danach die jeweiligen Spielseiten besuchen. Ziel, Ereignisse und Galaxiedaten bleiben erhalten.</p>'
            + '<button id="haa-stand-neueinlesen" type="button" style="font-size:12px;max-width:100%;white-space:normal;" title="Setzt nur HASAs Planungsstand nach Bestätigung zurück; löst keinen Aufstieg im Spiel aus.">Planungsstand zurücksetzen und neu erfassen</button></div>';
    }

    function baueAscensionDashboardHtml(status) {
        let html = '';
        html += '<div style="margin-bottom:8px;">';
        html += '<div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;">';
        html += '<a href="' + esc(HASA_GAME_ASCENSION_URL) + '" ';
        html += 'title="Ascension in Horizon öffnen" style="color:#FFD27C;font-size:24px;line-height:1;text-decoration:none;">➜</a>';
        html += '</div>';

        if (!status) {
            html += '<div style="margin-top:3px;color:#aaa;">noch keine Werte gelesen</div>';
            html += '</div>';
            return html;
        }

        const frei = formatZahl(status.apFrei);
        const investiert = formatZahl(status.apInvestiert);
        const gesamt = formatZahl(status.apGesamt);
        const tooltip = 'AP frei: ' + frei + '\nAP investiert: ' + investiert + '\nAP gesamt: ' + gesamt;

        html += '<div title="' + esc(tooltip) + '" ';
        html += 'style="margin-top:3px;font-size:16px;font-weight:bold;letter-spacing:.2px;cursor:help;">';
        html += '<span style="color:#7CFF7C;">' + esc(frei) + '</span>';
        html += ' <span style="color:#777;">/</span> ';
        html += '<span style="color:#8EB8FF;">' + esc(investiert) + '</span>';
        html += ' <span style="color:#777;">/</span> ';
        html += '<span style="color:#fff;">' + esc(gesamt) + '</span>';
        html += '</div>';
        if (status.apNaechsterReset !== null && status.apNaechsterReset !== undefined) {
            html += '<div style="margin-top:3px;color:#FFD27C;font-size:12px;">Beim nächsten Reset: <b>'
                + esc(formatZahl(status.apNaechsterReset)) + ' AP</b> <span style="color:#777;">(Horizon-Wert)</span></div>';
        }
        html += '</div>';
        return html;
    }

    function baueNavigationHtml() {
        const aktuell = ermittleAktuellenBereich();
        const eintraege = [
            { key: 'building', label: 'Gebäude', icon: '🏢', url: HASA_GAME_BUILDING_URL },
            { key: 'research', label: 'Forschung', icon: '🔬', url: HASA_GAME_RESEARCH_URL },
            { key: 'shipyard', label: 'Werft', icon: '🚀', url: HASA_GAME_SHIPYARD_URL },
            { key: 'fleet', label: 'Flotte', icon: '🎯', url: HASA_GAME_FLEET_URL }
        ];

        let html = '<nav class="haa-direktlinks" aria-label="Horizon-Direktlinks">';
        for (const e of eintraege) {
            const aktiv = aktuell === e.key
                || (e.key === 'research' && aktuell === 'forschung')
                || (e.key === 'building' && aktuell === 'gebäude');
            html += '<a href="' + esc(e.url) + '" aria-label="' + esc(e.label) + '" title="'
                + esc(e.label + ' direkt in Horizon öffnen') + '"' + (aktiv ? ' aria-current="page"' : '')
                + '><span aria-hidden="true">' + esc(e.icon) + '</span></a>';
        }
        return html + '</nav>';
    }

    function baueBereichsanalyseHtml() {
        const bereich = ermittleAktuellenBereich();
        const kandidaten = findeBauKandidaten();
        const laufend = kandidaten.filter(function (k) { return k.info.status === 'laeuft'; });
        const baubar = kandidaten.filter(function (k) { return k.info.status === 'baubar'; });

        let titel = 'Aktueller Bereich';
        if (bereich === 'building' || bereich === 'gebäude') titel = 'Gebäude';
        else if (bereich === 'research' || bereich === 'forschung') titel = 'Forschung';
        else if (bereich === 'shipyard') titel = 'Werft';
        else if (bereich === 'fleet') titel = 'Flotte';

        let html = '';
        html += '<div style="margin-top:4px;">';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;">';
        html += '<div style="color:#FFD27C;font-weight:bold;font-size:15px;">📊 Bereich</div>';
        html += '<div style="font-weight:bold;">' + esc(titel) + '</div>';
        html += '</div>';

        if (bereich === 'building' || bereich === 'gebäude'
                || bereich === 'research' || bereich === 'forschung') {
            const laengste = laufend.reduce(function (max, k) {
                const sec = Number(k.info.sekunden);
                return Number.isFinite(sec) && sec > max ? sec : max;
            }, 0);

            html += '<div style="margin-top:6px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;">';
            html += '<div><div style="font-size:18px;font-weight:bold;">' + esc(laufend.length) + '</div>';
            html += '<div style="font-size:11px;color:#aaa;">laufend</div></div>';
            html += '<div><div style="font-size:18px;font-weight:bold;">' + esc(baubar.length) + '</div>';
            html += '<div style="font-size:11px;color:#aaa;">baubar</div></div>';
            html += '<div><div style="font-size:18px;font-weight:bold;">'
                + esc(laengste > 0 ? formatSekunden(laengste) : '–') + '</div>';
            html += '<div style="font-size:11px;color:#aaa;">längste Restzeit</div></div>';
            html += '</div>';
        } else {
            html += '<div style="margin-top:5px;color:#aaa;font-size:12px;">';
            html += 'Kontextanzeige für diesen Bereich folgt später.';
            html += '</div>';
        }

        html += '</div>';
        return html;
    }




    // ===== [HASA-24] TechTree / STAN, Spielstand und Voraussetzungen =====
    // ==========================================================
    // HASA 1.0.2b – Forschungsplanung mit Forschungslistenfix
    // ==========================================================

    function techTreeRequest(url) {
        return new Promise(function (resolve, reject) {
            GM_xmlhttpRequest({
                method: 'GET',
                url: url,
                timeout: 20000,
                headers: { 'Accept': 'text/html,application/xhtml+xml' },
                onload: function (response) {
                    if (response.status >= 200 && response.status < 300) {
                        resolve(response.responseText || '');
                    } else {
                        reject(new Error('HTTP ' + response.status));
                    }
                },
                ontimeout: function () { reject(new Error('Zeitüberschreitung')); },
                onerror: function () { reject(new Error('Netzwerkfehler')); }
            });
        });
    }

    function normalisiereTechTreeText(textWert) {
        return String(textWert || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function normalisiereTechTreeName(name) {
        return normalisiereTechTreeText(name)
            .toLowerCase()
            .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
            .replace(/[^a-z0-9]+/g, ' ').trim();
    }

    function techTreeTypLabel(typ) {
        return ({ building: 'Gebäude', research: 'Forschung', ship: 'Schiffe', defense: 'Verteidigung', unknown: 'Unbekannt' })[typ] || 'Unbekannt';
    }

    function techTreeTypSymbol(typ) {
        return ({ building: '🏢', research: '🔬', ship: '🚀', defense: '🛡️', unknown: '•' })[typ] || '•';
    }

    function ermittleTechTreeTypAusStan(id, name) {
    const daten = ladeStanBestandMitFallback();
    if (!daten || !Array.isArray(daten.objects)) return 'unknown';
    const suchId = String(id || '').trim().toUpperCase();
    const suchName = normalisiereTechTreeName(name);
    let treffer = null;
    if (suchId) {
        treffer = daten.objects.find(function (o) {
            return String(o && o.id || '').trim().toUpperCase() === suchId;
        }) || null;
    }
    if (!treffer && suchName) {
        const kandidaten = daten.objects.filter(function (o) {
            return normalisiereTechTreeName(o && o.id) === suchName || normalisiereTechTreeName(o && o.name) === suchName;
        });
        if (kandidaten.length === 1) treffer = kandidaten[0];
    }
    const typ = treffer && String(treffer.type || '').toLowerCase();
    return ['building', 'research', 'ship', 'defense'].includes(typ) ? typ : 'unknown';
}

    function ermittleTechTreeTypAusIdUndName(id, name) {
        const kennung = String(id || '').toUpperCase();
        const n = normalisiereTechTreeName(name);

        // Gebäude mit irreführenden technischen IDs zuerst fest zuordnen.
        // Insbesondere ist SHIPYARD eine Raumschiffswerft und kein Schiff.
        if (/^(SHIPYARD|RESEARCHCENTER|COMPUTERCENTER|CONSTRUCTIONFACILITY|HEADQUARTER|INFRASTRUCTURE|TRADECENTER|SPACEPORT|SPACESTATION|METALMINE|CRYSTALMINE|FUELREFINERY|METALSTORAGE|CRYSTALSTORAGE|FUELSTORAGE|SOLARCOLLECTOR|ROBOTFACTORY|HABITATION|FISSIONREACTOR|FUSIONREACTOR|TIDALPOWERPLANT|RECYCLINGFACILITY|RESCUESTATION|SPACEOBSERVATORY)$/.test(kennung)) return 'building';
        if (/^(BLD|BUILD|STOR|SOL|HAB|ROB|HQ|LAB|YARD)/.test(kennung)) return 'building';
        if (/^(DEF|TUR|SHIELD|BUNK)/.test(kennung)) return 'defense';
        if (/^(RES|TECH|PHY|COMP|ENER|PSY|MAT|MINE|SOLT)/.test(kennung)) return 'research';
        if (/^(SCOL|CCOL|BCOL|COL|FIGHT|TRANS|CARGO)/.test(kennung)) return 'ship';
        // Verbindliche Spielregel: deutsche Namen mit der Endung „-technik“ sind Forschungen.
        // Diese Prüfung muss vor Gebäudebegriffen wie „Roboter“ oder „Solar“ stehen.
        if (/technik$/.test(n)) return 'research';
        if (/forschung|physik|computer|energie|psychologie|material|minentechnik/.test(n)) return 'research';
        if (/werft|mine|lager|kraftwerk|wohnbezirk|roboterfabrik|zentrum|verwaltung|bauhof|forschungseinrichtung|forschungslabor|raumhafen|raumstation|fabrik|hauptquartier|infrastruktur|sternwarte/.test(n)) return 'building';
        if (/schiff|kolonieschiff|frachter|jaeger|kreuzer/.test(n)) return 'ship';
        if (/verteidigung|geschuetz|schild|bunker/.test(n)) return 'defense';
        return 'unknown';
    }

    function ermittleTechTreeTypAusKontext(element) {
        const typen = [
            { muster: /^(Gebäude|Gebaeude)$/i, typ: 'building' },
            { muster: /^Forschungen?$/i, typ: 'research' },
            { muster: /^(Raumschiffe?|Schiffe?)$/i, typ: 'ship' },
            { muster: /^Verteidigung$/i, typ: 'defense' }
        ];
        let knoten = element;
        for (let runde = 0; runde < 80 && knoten; runde++) {
            let vorher = knoten.previousElementSibling;
            while (vorher) {
                const vorherText = normalisiereTechTreeText(vorher.textContent);
                for (const eintrag of typen) {
                    if (eintrag.muster.test(vorherText)) return eintrag.typ;
                }
                const treffer = typen.find(function (eintrag) {
                    return Array.from(vorher.querySelectorAll('h1,h2,h3,h4,h5,th,strong,b')).some(function (h) {
                        return eintrag.muster.test(normalisiereTechTreeText(h.textContent));
                    });
                });
                if (treffer) return treffer.typ;
                vorher = vorher.previousElementSibling;
            }
            knoten = knoten.parentElement;
        }
        return 'unknown';
    }

    function ermittleStufeNebenLink(link) {
        const kandidaten = [];
        const zeile = link.closest('tr');
        if (zeile) kandidaten.push(zeile.textContent);
        const parent = link.parentElement;
        if (parent) {
            kandidaten.push(parent.textContent);
            if (parent.nextElementSibling) kandidaten.push(parent.nextElementSibling.textContent);
        }
        if (link.nextSibling) kandidaten.push(link.nextSibling.textContent);
        for (const roh of kandidaten) {
            const t = normalisiereTechTreeText(roh);
            let m = t.match(/(?:Stufe|Level|Lvl\.?|Ausbaustufe)\s*:?\s*(\d+)/i);
            if (m) return Number(m[1]);
            m = t.match(/(?:>=|≥)\s*(\d+)/);
            if (m) return Number(m[1]);
            const zahlen = t.match(/\b\d+\b/g);
            if (zahlen && zahlen.length) return Number(zahlen[zahlen.length - 1]);
        }
        return null;
    }

    function ermittleTechTreeStufenmarkerFuerLink(link) {
        // Der Community-TechTree enthält zwei Richtungen:
        //   „Stufe N“    = Voraussetzungen dieses Objekts (Vorwärtspfad)
        //   „ab Stufe N“ = Reverse-Liste: wofür dieses Objekt später gebraucht wird
        // Für die Zielplanung darf ausschließlich „Stufe N“ verwendet werden.
        if (!link || !link.ownerDocument) return null;

        function markerAusElement(element) {
            if (!element || element === link || element.contains(link)) return null;
            const t = normalisiereTechTreeText(element.textContent);
            if (!t || t.length > 100) return null;
            let m = t.match(/^ab\s+Stufe\s*:?[ \t]*(\d+)\b/i);
            if (m) return { level: Number(m[1]), reverse: true, text: t };
            m = t.match(/^Stufen?\s*:?[ \t]*(\d+)(?:\s*[-–—]\s*\d+)?\b/i);
            if (m) return { level: Number(m[1]), reverse: false, text: t };
            return null;
        }

        const doc = link.ownerDocument;
        const elemente = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,strong,b,th,div,span'));
        let letzter = null;
        for (const el of elemente) {
            const lage = el.compareDocumentPosition(link);
            if (!(lage & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
            const marker = markerAusElement(el);
            if (marker) letzter = marker;
        }
        return letzter;
    }

    function istTechTreeReverseKontext(link) {
        let el = link;
        for (let i = 0; i < 10 && el; i++, el = el.parentElement) {
            const kennung = [el.id, el.className, el.getAttribute && el.getAttribute('data-tab'), el.getAttribute && el.getAttribute('aria-label')]
                .filter(Boolean).join(' ').toLowerCase();
            if (/reverse|revers|rueckwaerts|rückwärts/.test(kennung)) return true;
            if (el.hidden || (el.getAttribute && el.getAttribute('aria-hidden') === 'true')) return true;
        }
        return false;
    }

    function parseTechTreeObjekt(html, erwarteteId) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const bodyText = normalisiereTechTreeText(doc.body ? doc.body.textContent : '');
        const titelTreffer = bodyText.match(/Details\s*-\s*(.+?)\s*\(([A-Z0-9_-]+)\)\s*\[\s*Finale Stufe:\s*(\d+)\s*\]/i);
        const objektId = titelTreffer ? titelTreffer[2].toUpperCase() : String(erwarteteId || '').toUpperCase();
        const name = titelTreffer ? normalisiereTechTreeText(titelTreffer[1]) : objektId;
        const finaleStufe = titelTreffer ? Number(titelTreffer[3]) : null;
        const requirements = [];
        const gesehen = new Set();

        Array.from(doc.querySelectorAll('a[href*="/objects/"][href*="/id/"]')).forEach(function (link) {
            const href = link.getAttribute('href') || '';
            const idTreffer = href.match(/\/objects\/(?:[^/?#]+\/)*?id\/([^/?#]+)/i);
            if (!idTreffer) return;
            const id = decodeURIComponent(idTreffer[1]).toUpperCase();
            if (!id || id === objektId) return;

            if (istTechTreeReverseKontext(link)) return;
            const marker = ermittleTechTreeStufenmarkerFuerLink(link);

            // 1.1 poliert – allgemeiner Gebäude-Fix:
            // Der Community-TechTree beschriftet die BASIS-Voraussetzungen vieler
            // Gebäude nicht ausdrücklich mit „Stufe 1“. Zusätzliche Anforderungen
            // höherer Stufen tragen dagegen einen Stufenmarker (z. B. Stufe 19).
            // Markerlose echte Tabellenzeilen sind daher Grundvoraussetzungen für Stufe 1.
            if (marker && marker.reverse) return;
            const level = ermittleStufeNebenLink(link);
            if (!Number.isFinite(level)) return;

            let appliesToLevel = null;
            if (marker && Number.isFinite(marker.level)) {
                appliesToLevel = marker.level;
            } else {
                const zeile = link.closest('tr');
                if (!zeile) return;
                appliesToLevel = 1;
            }
            const eindeutig = appliesToLevel + ':' + id + ':' + level;
            if (gesehen.has(eindeutig)) return;

            const reqName = normalisiereTechTreeText(link.textContent) || id;
            let typ = ermittleTechTreeTypAusStan(id, reqName);
            if (typ === 'unknown') typ = ermittleTechTreeTypAusIdUndName(id, reqName);
            if (typ === 'unknown') typ = ermittleTechTreeTypAusKontext(link);
            gesehen.add(eindeutig);
            requirements.push({ id: id, name: reqName, type: typ, level: level, appliesToLevel: appliesToLevel });
        });

        return {
            id: objektId,
            name: name,
            type: ermittleTechTreeTypAusIdUndName(objektId, name),
            finalLevel: finaleStufe,
            requirements: requirements,
            sourceUrl: TECHTREE_BASIS_URL + encodeURIComponent(String(objektId || '').toLowerCase()),
            fetchedAt: Date.now()
        };
    }

    function ermittleTechTreeStufeAusKopf(kopf, nurKopf) {
        if (!kopf) return null;

        const body = findeKoerperZeileZumKopf(kopf);
        const container = kopf.closest(
            'form, .BldTable, .ResTable, .BldContainerAccordionBox, .ResContainerAccordionBox'
        ) || kopf.parentElement;
        const texte = (nurKopf ? [text(kopf)] : [text(kopf), text(body), text(container)]).filter(Boolean);
        const muster = [
            /(?:Ausbaustufe|Forschungsstufe|Forschungslevel|Stufe|Level|Lvl\.?)\s*:?\s*(\d+)/i,
            /\(\s*(?:Ausbaustufe|Forschungsstufe|Forschungslevel|Stufe|Level|Lvl\.?)\s*:?\s*(\d+)\s*\)/i,
            /(?:aktuell|derzeit|erforscht)\s*:?\s*(\d+)/i
        ];

        for (const roh of texte) {
            for (const regex of muster) {
                const treffer = roh.match(regex);
                if (treffer) return Number(treffer[1]);
            }
        }

        // Bei Forschung sind Beschreibungen, Voraussetzungen, Kosten und andere
        // Forschungen keine Quelle für den eigenen Stand. Ohne klare Kopfstufe
        // bleibt der bekannte Stand erhalten (bzw. Forschen unten ergibt Stufe 0).
        if (nurKopf) return null;

        // Horizon zeigt die Stufe teilweise nur als erste reine Zahl in einer
        // Funktionszeile. Nur kleine plausible Stufen akzeptieren, niemals Kosten.
        const funktionsWerte = container
            ? Array.from(container.querySelectorAll('.BldFunctionRight, .BldFunction, td')).map(text)
            : [];
        for (const wert of funktionsWerte) {
            const m = wert.match(/^\s*(\d{1,3})\s*$/);
            if (m && Number(m[1]) <= 100) return Number(m[1]);
        }
        return null;
    }

    function leseTechTreeNameAusKopf(kopf) {
        if (!kopf) return '';
        const fett = kopf.querySelector('b, strong');
        let name = text(fett) || leseGebaeudeNameAusKopf(kopf) || text(kopf);
        name = String(name)
            .replace(/\s*[-–]\s*\d[\d'.]*\s*(?:Tonnen-?Typ|ts).*$/i, '')
            .replace(/\s*\([A-Z0-9_-]{2,8}\)\s*$/i, '')
            .replace(/\s*\((?:Ausbaustufe|Forschungsstufe|Stufe|Level)\s*:?\s*\d+\)\s*$/i, '')
            .trim();
        return normalisiereGebaeudename(name);
    }

    function ermittleTechnischeIdAusKopf(kopf) {
        if (!kopf) return '';
        // The ID in this exact heading is stronger evidence than a neighbouring image.
        const marker = text(kopf).match(/\(\s*([a-z0-9_-]{2,40})\s*-\s*(?:Ausbaustufe|Forschungsstufe|Stufe)\s+\d+/i);
        if (marker) return marker[1].toUpperCase();
        const sichereDatenId = String((kopf.dataset && (kopf.dataset.id || kopf.dataset.object || kopf.dataset.key)) || '').trim().toUpperCase();
        if (/^[A-Z0-9_-]{2,40}$/.test(sichereDatenId)) return sichereDatenId;
        const container = findeKoerperZeileZumKopf(kopf);
        const bild = container && container.querySelector('img[alt]');
        const alt = bild ? String(bild.getAttribute('alt') || '').trim().toUpperCase() : '';
        if (/^[A-Z0-9_-]{2,40}$/.test(alt)) return alt;
        const datenId = String((kopf.dataset && (kopf.dataset.id || kopf.dataset.object || kopf.dataset.key)) || '').trim().toUpperCase();
        if (/^[A-Z0-9_-]{2,40}$/.test(datenId)) return datenId;

        // Noch nicht erforschte Horizon-Einträge tragen teilweise keine
        // Stufenangabe und zeigen als Überschrift nur die interne Kennung,
        // beispielsweise „sensortech“. Diese Kennung muss den alten
        // id:SENSORTECH-Eintrag gezielt überschreiben können.
        const titel = kopf.querySelector('b, strong') || kopf;
        const rohTitel = String(titel.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^[a-z][a-z0-9_-]{1,39}$/.test(rohTitel)) return rohTitel.toUpperCase();
        return '';
    }

    // Owner- and round-scoped page snapshots. Compare only the same visible category.
    function hasaVergleicheDurchbruchStand(context,typ,observed,now) {
        const owner=ereignisScannerBenutzer();if(!owner || !Object.keys(observed).length)return;
        now=now||Date.now();
        const key='hasa_durchbruch_vergleich_v1_'+HASA_RUNDE+'_'+owner;
        const snapshots=laden(key,{})||{},previous=snapshots[context];
        snapshots[context]={at:now,items:observed};speichern(key,snapshots);
        if(!previous || now-previous.at>86400000)return;
        const changes=[];
        for(const [id,item] of Object.entries(observed)){
            const before=previous.items[id];
            if(!before)changes.push('Neu sichtbar: '+item.name+' ('+id+'); angezeigter Stand '+item.level);
            else if(item.level>before.level)changes.push(item.name+' ('+id+'): '+before.level+' → '+item.level);
        }
        if(!changes.length)return;
        const events=laden(STORAGE_EREIGNIS_REGISTER,[])||[];
        const matches=events.filter(function(e){
            if(String(e.ownerId)!==String(owner) || e.round!==HASA_RUNDE || !e.systemEvent || !e.messageId
                || !/^Techn(?:ologischer|ischer|ologische|ische) Durchbr(?:uch|üche)$/i.test(e.eventType||e.subject||''))return false;
            const at=hasaMotivationStartzeit(e.reportedTimeText);
            if(at===null || at<=previous.at || at>now)return false;
            if(typ==='building' || typ==='ship'){
                const pos=e.position;if(!pos || !context.includes('|'+pos.galaxy+':'+pos.system+':'+pos.orbit+'|'))return false;
            }
            return true;
        });
        // More than one notice: retain no arbitrary attribution to one of them.
        if(matches.length!==1)return;
        const e=matches[0],description=typ+' · '+new Date(previous.at).toISOString()+' bis '+new Date(now).toISOString()
            +' (Beobachtungsvergleich, keine sichere Ursachenzuordnung): '+changes.join('; ');
        e.stateComparisons=e.stateComparisons||[];
        if(!e.stateComparisons.includes(description)){
            e.stateComparisons.push(description);e.stateComparisons=e.stateComparisons.slice(-12);
            speichern(STORAGE_EREIGNIS_REGISTER,events);planeHasaEventSync();
        }
    }

    function speichereTechTreeSpielstandAusSeite() {
        const bereich = ermittleAktuellenBereich();
        const typ = (bereich === 'research' || bereich === 'forschung') ? 'research'
            : ((bereich === 'building' || bereich === 'gebäude') ? 'building'
            : (bereich === 'shipyard' ? 'ship' : ''));
        if (!typ) return 0;

        const speicherKey = typ === 'building' ? techTreeGebaeudeSpeicherKey() : techTreeAktuellerStandKey();
        if (!speicherKey) return 0;
        const stand = laden(speicherKey, {});
        const neu = stand && typeof stand === 'object' && !Array.isArray(stand) ? stand : {};

        // 1.2.0-alpha.3: Eine geöffnete Horizon-Unterseite zeigt nicht zwingend
        // alle bereits vorhandenen Gebäude oder Forschungen. Darum den bekannten
        // Spielstand hier nur ergänzen/aktualisieren und niemals allein wegen
        // Nichtanzeige löschen. Ein tatsächlich erneut gelesener Eintrag ersetzt
        // seinen alten Wert weiterhin vollständig; dadurch kann auch eine nach
        // Neustart/Ascension sichtbar gewordene kleinere Stufe korrigiert werden.

        let gefunden = 0;
        const beobachtet={}, sichereGebaeude={};
        const merke=function(e){beobachtet[e.id||normalisiereTechTreeName(e.name)]={name:e.name,level:e.level};};
        const koepfe = Array.from(document.querySelectorAll('.BldClsRow, .ResClsRow, [class*="ClsRow"]'));

        koepfe.forEach(function (kopf) {
            if (!kopf || kopf.closest('#haa-box')) return;
            if(typ==='building'){
                const item=hasaGebaeudeStufe(kopf);
                if(item){
                    if(!Object.prototype.hasOwnProperty.call(sichereGebaeude,item.id))sichereGebaeude[item.id]=item;
                    else if(sichereGebaeude[item.id]?.level!==item.level)sichereGebaeude[item.id]=null;
                }
            }
            const name = leseTechTreeNameAusKopf(kopf);
            // Eigene Stufen nur aus dem jeweiligen Kopf lesen. Gebäude auf Stufe 0
            // haben oft keinen Stufenmarker; Kosten und Nachbargebäude sind kein Ersatz.
            let level = ermittleTechTreeStufeAusKopf(kopf, typ === 'research' || typ === 'building');
            const body = findeKoerperZeileZumKopf(kopf);
            // Horizon beschriftet einen laufenden Bau bereits mit der Zielstufe,
            // obwohl bis zum Ablauf des Timers nur die vorherige Stufe vorhanden ist.
            // Beispiel: „wird gebaut … Ausbaustufe 10“ bedeutet aktuell Stufe 9.
            const laufend = (typ === 'building' && istLaufenderBau(kopf, body))
                || (typ === 'research' && /wird erforscht/i.test(text(kopf)+' '+text(body)));
            const zielLevel = laufend && Number.isFinite(level) ? level : null;
            if (laufend && Number.isFinite(level)) {
                level = Math.max(0, level - 1);
            }
            if (typ === 'research' && !Number.isFinite(level) && body) {
                const hatForschen = Array.from(body.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
                    .some(function (element) {
                        const beschriftung = element.tagName === 'INPUT'
                            ? String(element.value || '') : text(element);
                        return /^forschen$/i.test(beschriftung.trim());
                    });
                if (hatForschen) level = 0;
            }
            if (typ === 'building' && !Number.isFinite(level) && body && !istLaufenderBau(kopf, body)) {
                const titel = kopf.querySelector('b, strong') || kopf;
                const interneKennung = String(titel.textContent || '').trim();
                const hatBauen = Array.from(body.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
                    .some(function (element) {
                        return /^bauen$/i.test((element.tagName === 'INPUT' ? String(element.value || '') : text(element)).trim());
                    });
                // Horizon zeigt noch nicht gebaute Einträge als interne Kennung
                // (z. B. infrastructure) mit Bauaktion. Das korrigiert auch Altwerte.
                if (/^[a-z][a-z0-9_-]{1,39}$/.test(interneKennung) && hatBauen) level = 0;
            }
            if (typ === 'ship' && !Number.isFinite(level)) level = 1;
            if (!name || name === 'Bauauftrag' || !Number.isFinite(level)) return;

            const technischeId = ermittleTechnischeIdAusKopf(kopf);
            const eintrag = { id: technischeId || '', name: name, level: level, targetLevel: zielLevel, running: laufend, type: typ, seenAt: Date.now() };
            const schluessel = normalisiereTechTreeName(name);
            merke(eintrag);
            neu[schluessel] = eintrag;
            if (technischeId) neu['id:' + technischeId] = eintrag;

            const kurz = normalisiereTechTreeName(name
                .replace(/^(grundlagen der|grundlagen von|erweiterte|allgemeine)\s+/i, '')
                .replace(/\s+(forschung|technik)$/i, ''));
            if (kurz && kurz !== schluessel) neu[kurz] = eintrag;
            gefunden++;
        });

        // 1.0.3j: Horizon-Forschungsseite zusätzlich direkt aus den sichtbaren
        // Forschungs-Kopfzeilen lesen. Das ist absichtlich unabhängig von den
        // CSS-Klassennamen, weil Horizon hier unterschiedliche Row-Klassen nutzt.
        //
        // Beispiel:
        //   Physik 16 (physics - Forschungsstufe 16)
        //
        // Wichtig: Nur auf der echten Forschungsseite anwenden. Der Ausdruck
        // „Forschungsstufe“ verhindert außerdem, dass HASA-eigene Planzeilen
        // versehentlich als Spielstand eingelesen werden.
        if (typ === 'research') {
            const sichtText = document.body ? document.body.innerText : '';
            const zeilen = sichtText.split(/\n+/)
                .map(function (z) { return z.replace(/\s+/g, ' ').trim(); })
                .filter(Boolean);

            zeilen.forEach(function (zeile) {
                const m = zeile.match(/^(.{1,100}?)\s+(\d{1,3})\s*\(\s*([a-z0-9_-]{2,40})\s*-\s*Forschungsstufe\s+(\d{1,3})\s*\)/i);
                if (!m) return;

                const name = normalisiereGebaeudename(m[1]);
                const technischeId = String(m[3] || '').trim().toUpperCase();
                const level = Number(m[4]);

                if (neu['id:' + technischeId] && neu['id:' + technischeId].running) return;

                if (!name || !technischeId || !Number.isFinite(level)) return;

                const eintrag = {
                    id: technischeId,
                    name: name,
                    level: level,
                    type: 'research',
                    seenAt: Date.now(),
                    quelle: 'horizon-forschungs-kopfzeile'
                };

                const schluessel = normalisiereTechTreeName(name);
                merke(eintrag);
                neu[schluessel] = eintrag;
                neu['id:' + technischeId] = eintrag;

                const kurz = normalisiereTechTreeName(name
                    .replace(/^(grundlagen der|grundlagen von|erweiterte|allgemeine)\s+/i, '')
                    .replace(/\s+(forschung|technik)$/i, ''));
                if (kurz && kurz !== schluessel) neu[kurz] = eintrag;
                gefunden++;
            });
        }

        if (typ === 'building') {
            const sichtText = document.body ? document.body.innerText : '';
            sichtText.split(/\n+/).map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(function (zeile) {
                const m = zeile.match(/^(.{1,120}?)\s*\(\s*([a-z0-9_-]{2,50})\s*-\s*Ausbaustufe\s+(\d{1,3})\s*\)/i);
                if (!m) return;
                const name = normalisiereGebaeudename(m[1]);
                const technischeId = String(m[2] || '').trim().toUpperCase();
                let level = Number(m[3]);
                if (/wird gebaut/i.test(m[1])) level = Math.max(0, level - 1);
                if (!name || !technischeId || !Number.isFinite(level)) return;
                const eintrag = { id: technischeId, name, level, type: 'building', seenAt: Date.now(), quelle: 'horizon-gebaeude-kopfzeile' };
                merke(eintrag);
                neu['id:' + technischeId] = eintrag;
                neu[normalisiereTechTreeName(name)] = eintrag;
                gefunden++;
            });
        }

        if(typ==='building')hasaGebaeudeAusSeite(sichereGebaeude);
        if (gefunden) {
            speichern(speicherKey, neu);
            const url=new URL(window.location.href),position=leseHasaProduktion();
            const pos=position && position.position;
            const scope=typ==='research'?'global':(pos?pos.galaxy+':'+pos.system+':'+pos.orbit:'unbekannt');
            const category=['area','tab','type'].map(k=>k+'='+String(url.searchParams.get(k)||'')).join('&');
            if(scope!=='unbekannt')hasaVergleicheDurchbruchStand(typ+'|'+scope+'|'+category,typ,beobachtet);
        }
        return gefunden;
    }

    function techTreeAktuellerStandKey() {
        const generation = laden(STORAGE_TECHTREE_SPIELSTAND + '_neueinlesen', '');
        return STORAGE_TECHTREE_SPIELSTAND + (generation ? '_neu_' + generation : '');
    }

    function techTreeSpielstandNeuEinlesen() {
        if (!window.confirm('Forschungs- und Gebäudestände für alle Planeten neu einlesen? Der alte Planungsstand wird nicht mehr verwendet. Besuche danach deine Forschungs- und Gebäudeseiten. Bekannte Forschungen beginnen im Planer bei Stufe 0, bis ihre Stufe eingelesen wurde. Ziel, Ereignisse und Galaxiedaten bleiben erhalten.')) return false;
        // Keep old snapshots intact; a durable generation selects a fresh namespace.
        speichern(STORAGE_TECHTREE_SPIELSTAND + '_neueinlesen', Date.now().toString(36) + '_' + Math.random().toString(36).slice(2));
        const owner = ereignisScannerBenutzer();
        if (owner) speichern('hasa_durchbruch_vergleich_v1_' + HASA_RUNDE + '_' + owner, {});
        speichern(STORAGE_TECHTREE_DEBUG, {});
        speichereTechTreeSpielstandAusSeite();
        baueBox();
        return true;
    }

    // A planet ID selector may disappear on research pages. Keep explicitly learned
    // aliases; never use the last visited planet as a fallback for a different one.
    function techTreeGebaeudeSpeicherKey() {
        if (typeof HAA_PLAN_LESEKONTEXT === 'undefined' || !HAA_PLAN_LESEKONTEXT) return ermittleTechTreeGebaeudeSpeicherKey();
        if (!HAA_PLAN_LESEKONTEXT.planetErmittelt) {
            HAA_PLAN_LESEKONTEXT.planetKey = ermittleTechTreeGebaeudeSpeicherKey();
            HAA_PLAN_LESEKONTEXT.planetErmittelt = true;
        }
        return HAA_PLAN_LESEKONTEXT.planetKey;
    }
    function ermittleTechTreeGebaeudeSpeicherKey() {
        const auswahl = document.querySelector('select.PlanetSelectBox');
        const id = auswahl && String(auswahl.value || '').trim();
        const kopf = document.querySelector('.ResPlanetName');
        const name = (kopf && text(kopf)) || findeAktuellenPlanetennamen();
        if (!name || name === 'Planet nicht erkannt') return null;
        const base = techTreeAktuellerStandKey(), mapKey = base + '_planet_aliases';
        const originalAliases = JSON.stringify(laden(mapKey, {}) || {});
        const aliases = JSON.parse(originalAliases), nameKey = 'name:' + name.trim();
        const coords = new Set();
        document.querySelectorAll('.TickPlanetEntry[onmouseover]').forEach(function(node) {
            const m = String(node.getAttribute('onmouseover') || '').match(/CAPTION\s*,\s*['"](\d+\s*:\s*\d+\s*:\s*\d+)\s*-\s*([^'"]+)['"]/i);
            if (m && m[2].trim() === name.trim()) coords.add(m[1].replace(/\s/g,''));
        });
        const known = Array.isArray(aliases[nameKey]) ? aliases[nameKey] : [];
        const planet = coords.size === 1 ? 'pos:' + [...coords][0] : id ? 'id:' + id : known.length === 1 ? known[0] : known.length > 1 ? '' : nameKey;
        if (!planet || coords.size > 1 && !id) return null;
        const all = new Set([...known, planet]);
        // An explicitly selected ID and unique coordinates prove the alias, without
        // merging two unrelated planets that merely share a name.
        if (id && coords.size === 1) all.delete('id:' + id);
        if (all.has(nameKey) && all.size > 1) all.delete(nameKey);
        aliases[nameKey] = [...all];
        const keyFor = p => base + '_planet_' + encodeURIComponent(p);
        const target = keyFor(planet), originalTarget = JSON.stringify(laden(target,{}) || {}), merged = JSON.parse(originalTarget);
        const proven = [planet];
        if (id) proven.push('id:' + id);
        if (known.length <= 1 && coords.size <= 1) proven.push(nameKey);
        for (const alias of proven) for (const [k,v] of Object.entries(laden(keyFor(alias),{}) || {})) {
            if (!merged[k] || Number(v.seenAt || 0) > Number(merged[k].seenAt || 0)) merged[k] = v;
        }
        if (originalTarget !== JSON.stringify(merged)) speichern(target,merged);
        if (originalAliases !== JSON.stringify(aliases)) speichern(mapKey,aliases);
        return target;
    }

    function ermittleErfuellungsstand(req) {
        const reqId = String(req && req.id || '').trim().toUpperCase();
        const typ = req.type && req.type !== 'unknown' ? req.type : ermittleTechTreeTypAusIdUndName(reqId, req.name);
        const key = typ === 'building' ? techTreeGebaeudeSpeicherKey() : techTreeAktuellerStandKey();
        const stand = key ? laden(key, {}) : {};
        const passt = e => e && (!e.id || !reqId || String(e.id).toUpperCase() === reqId)
            && (!e.type || typ === 'unknown' || e.type === typ);
        let eintrag = stand && stand['id:' + reqId];
        if (!passt(eintrag)) eintrag = stand && stand[normalisiereTechTreeName(req.name)];
        if (!passt(eintrag)) eintrag = null;
        const level = eintrag && eintrag.level;
        let aktuell = level !== null && level !== undefined && level !== '' && Number.isFinite(Number(level))
            && Number(level) >= 0 ? Number(level) : null;
        if (aktuell === null && typ === 'research' && reqId) {
            const objekt = (laden(STORAGE_TECHTREE_GRAPH, {}) || {})[reqId];
            if (objekt?.type === 'research' || ermittleTechTreeTypAusStan(reqId, '') === 'research') aktuell = 0;
        }
        return { aktuell: aktuell, erledigt: aktuell !== null && aktuell >= Number(req.level),
            bekannt: aktuell !== null, running: !!(eintrag && eintrag.running), targetLevel: eintrag && eintrag.targetLevel,
            seenAt: eintrag && eintrag.seenAt };
    }

    function normalisiereStanKategorie(roh) {
        const t = normalisiereTechTreeText(roh).toLowerCase();
        if (/geb[aä]ude|building/.test(t)) return 'building';
        if (/forschung|research|technik/.test(t)) return 'research';
        if (/schiff|ship|flotte/.test(t)) return 'ship';
        if (/verteidigung|defen[cs]e|abwehr/.test(t)) return 'defense';
        return 'unknown';
    }

    function ermittleStanDatenstandAusDateiname(name) {
        const m = String(name || '').match(/(20\d{6})/);
        return m ? m[1] : '';
    }

    function parseStanXml(xmlText, dateiname) {
        const inhalt = String(xmlText || '');
        let doc = new DOMParser().parseFromString(inhalt, 'application/xml');
        let importWarning = '';
        if (doc.querySelector('parsererror')) {
            // STAN hängt gelegentlich HTML-formatierte PHP-Diagnosen an das fertige
            // XML an. Nur diesen bekannten Nachspann abtrennen, nie XML reparieren.
            const ende = inhalt.lastIndexOf('</statistic>');
            if (ende >= 0) {
                const nachspann = inhalt.slice(ende + '</statistic>'.length);
                const serverDiagnosen = /^(?:\s*<br\s*\/?>\s*<b>(?:Notice|Warning|Deprecated|Strict Standards)<\/b>:\s*[^<]*(?:<b>[^<]*<\/b>[^<]*)*<br\s*\/?>\s*)+$/i;
                if (serverDiagnosen.test(nachspann)) {
                    doc = new DOMParser().parseFromString(inhalt.slice(0, ende + '</statistic>'.length), 'application/xml');
                    importWarning = 'Angehängte STAN-Serverwarnungen wurden ignoriert.';
                }
            }
        }
        const parserFehler = doc.querySelector('parsererror');
        if (parserFehler || !doc.documentElement || doc.documentElement.nodeName.toLowerCase() !== 'statistic') {
            throw new Error('Die Datei ist keine lesbare STAN-Statistik-XML.');
        }
        const bereiche = [
            { tag: 'buildings', type: 'building' },
            { tag: 'researches', type: 'research' },
            { tag: 'ships', type: 'ship' },
            { tag: 'defense', type: 'defense' }
        ];
        const objects = [];
        let order = 0;
        bereiche.forEach(function (bereich) {
            const wurzel = doc.querySelector(bereich.tag);
            if (!wurzel) return;
            Array.from(wurzel.querySelectorAll(':scope > category')).forEach(function (kat) {
                const category = String(kat.getAttribute('name') || '').trim();
                Array.from(kat.querySelectorAll(':scope > object')).forEach(function (obj) {
                    const id = String(obj.getAttribute('name') || '').trim().toUpperCase();
                    if (!id) return;
                    const stufen = Array.from(obj.querySelectorAll('count[level]')).map(function (c) { return Number(c.getAttribute('level')); }).filter(Number.isFinite);
                    objects.push({ id: id, name: id, type: bereich.type, category: category, maxLevel: stufen.length ? Math.max.apply(Math, stufen) : null, order: ++order });
                });
            });
        });
        if (!objects.length) throw new Error('Keine Gebäude, Forschungen, Schiffe oder Verteidigungen gefunden.');
        return { objects: objects, dataDate: ermittleStanDatenstandAusDateiname(dateiname), fileName: String(dateiname || ''), importedAt: Date.now(), source: 'file', importWarning: importWarning };
    }

    function istNutzbarerStanBestand(daten) {
        return !!(daten && Array.isArray(daten.objects) && daten.objects.length);
    }

    function letzteGespeicherteStanVersion() {
        const versionen = laden(STORAGE_STAN_VERSIONEN, []);
        if (!Array.isArray(versionen)) return null;
        for (let i = versionen.length - 1; i >= 0; i -= 1) {
            if (istNutzbarerStanBestand(versionen[i])) return versionen[i];
        }
        return null;
    }

    function stelleGespeichertenStanFallbackWiederHer() {
        const alt = letzteGespeicherteStanVersion();
        if (!alt) return null;
        const daten = {
            objects: alt.objects,
            dataDate: String(alt.dataDate || ''),
            fileName: String(alt.fileName || 'letzter gespeicherter STAN-Bestand'),
            importedAt: Number(alt.importedAt) || Date.now(),
            source: 'stored-version-fallback'
        };
        speichern(STORAGE_STAN_STAMMDATEN, daten);
        speichern(STORAGE_STAN_STATUS, {
            state: 'ok',
            message: 'Kein aktueller Stand vorhanden – letzter gespeicherter STAN-Bestand bleibt aktiv.',
            at: Date.now(), dataDate: daten.dataDate, fileName: daten.fileName
        });
        return daten;
    }

    function parseTechTreeListe(htmlText, typ, startOrder) {
        const doc = new DOMParser().parseFromString(String(htmlText || ''), 'text/html');
        const gesehen = {};
        let order = Number(startOrder) || 0;
        return Array.from(doc.querySelectorAll('a[href*="/objects/details/id/"]')).reduce(function (liste, link) {
            const href = String(link.getAttribute('href') || '');
            const treffer = href.match(/\/objects\/details\/id\/([^/?#]+)/i);
            if (!treffer) return liste;
            let id = '';
            try { id = decodeURIComponent(treffer[1]); } catch (_) { id = treffer[1]; }
            id = String(id || '').trim().toUpperCase();
            if (!id || gesehen[id]) return liste;
            gesehen[id] = true;
            const name = normalisiereTechTreeText(link.textContent) || id;
            const umfeld = link.closest('tr,li') || link.parentElement;
            const stufenTreffer = normalisiereTechTreeText(umfeld && umfeld.textContent).match(/0\s*\/\s*(\d+)/);
            liste.push({
                id: id,
                name: name,
                type: typ,
                category: techTreeTypLabel(typ),
                maxLevel: stufenTreffer ? Number(stufenTreffer[1]) : null,
                order: ++order
            });
            return liste;
        }, []);
    }

    function ladeTechTreeBasisstand() {
        if (HAA_STAN_FALLBACK_LAEUFT) return HAA_STAN_FALLBACK_LAEUFT;
        speichern(STORAGE_STAN_STATUS, {
            state: 'loading',
            message: 'Kein STAN-Bestand vorhanden – Community-TechTree wird automatisch als Basisstand geladen …',
            at: Date.now()
        });
        HAA_STAN_FALLBACK_LAEUFT = Promise.all(TECHTREE_LISTEN.map(function (quelle) {
            return techTreeRequest(quelle.url).then(function (htmlText) {
                return { type: quelle.type, html: htmlText };
            });
        })).then(function (antworten) {
            // Ein inzwischen erfolgter XML-Import hat Vorrang vor der Netzwerkantwort.
            const inzwischen = laden(STORAGE_STAN_STAMMDATEN, null);
            if (istNutzbarerStanBestand(inzwischen)) return inzwischen;
            let objects = [];
            antworten.forEach(function (antwort) {
                objects = objects.concat(parseTechTreeListe(antwort.html, antwort.type, objects.length));
            });
            if (!objects.length) throw new Error('Der Community-TechTree enthielt keine lesbaren Objekte.');
            const daten = {
                objects: objects,
                dataDate: '',
                fileName: 'Community-TechTree',
                importedAt: Date.now(),
                source: 'techtree-fallback'
            };
            speichern(STORAGE_STAN_STAMMDATEN, daten);
            speichern(STORAGE_STAN_STATUS, {
                state: 'ok',
                message: objects.length + ' TechTree-Objekte automatisch als Basisstand geladen.',
                at: Date.now(), fileName: daten.fileName
            });
            return daten;
        }).catch(function (e) {
            speichern(STORAGE_STAN_STATUS, {
                state: 'error',
                message: 'Automatischer Basisstand nicht erreichbar: ' + String(e && e.message || e) + ' Eine STAN-XML kann weiterhin von Hand eingelesen werden.',
                at: Date.now()
            });
            return null;
        }).finally(function () {
            baueBox();
            HAA_STAN_FALLBACK_LAEUFT = null;
        });
        return HAA_STAN_FALLBACK_LAEUFT;
    }

    // Öffentliche Objektkennungen aus der Original-STAN, keine Spielerstände.
    const HASA_STAN_BASISZIELE = [{"id":"SEDR","name":"SEDR","type":"ship","category":"Sonden","order":1,"knownDataDate":"20260927"},{"id":"SSCD","name":"SSCD","type":"ship","category":"Sonden","order":2,"knownDataDate":"20260927"},{"id":"SSDR","name":"SSDR","type":"ship","category":"Sonden","order":3,"knownDataDate":"20260927"},{"id":"EXDR","name":"EXDR","type":"ship","category":"Sonden","order":4,"knownDataDate":"20260927"},{"id":"SPDR","name":"SPDR","type":"ship","category":"Sonden","order":5,"knownDataDate":"20260927"},{"id":"SCDR","name":"SCDR","type":"ship","category":"Sonden","order":6,"knownDataDate":"20260927"},{"id":"SUDR","name":"SUDR","type":"ship","category":"Sonden","order":7,"knownDataDate":"20260927"},{"id":"SPND","name":"SPND","type":"ship","category":"Sonden","order":8,"knownDataDate":"20260927"},{"id":"PRDR","name":"PRDR","type":"ship","category":"Sonden","order":9,"knownDataDate":"20260927"},{"id":"LPRD","name":"LPRD","type":"ship","category":"Sonden","order":10,"knownDataDate":"20260927"},{"id":"SPST","name":"SPST","type":"ship","category":"Sonden","order":11,"knownDataDate":"20260927"},{"id":"RSCD","name":"RSCD","type":"ship","category":"Sonden","order":12,"knownDataDate":"20260927"},{"id":"ASPD","name":"ASPD","type":"ship","category":"Sonden","order":13,"knownDataDate":"20260927"},{"id":"ASCD","name":"ASCD","type":"ship","category":"Sonden","order":14,"knownDataDate":"20260927"},{"id":"ASED","name":"ASED","type":"ship","category":"Sonden","order":15,"knownDataDate":"20260927"},{"id":"ASUD","name":"ASUD","type":"ship","category":"Sonden","order":16,"knownDataDate":"20260927"},{"id":"SCOL","name":"SCOL","type":"ship","category":"Kolonisationsschiffe","order":17,"knownDataDate":"20260927"},{"id":"GRCO","name":"GRCO","type":"ship","category":"Kolonisationsschiffe","order":18,"knownDataDate":"20260927"},{"id":"CCOL","name":"CCOL","type":"ship","category":"Kolonisationsschiffe","order":19,"knownDataDate":"20260927"},{"id":"FCOL","name":"FCOL","type":"ship","category":"Kolonisationsschiffe","order":20,"knownDataDate":"20260927"},{"id":"LRCO","name":"LRCO","type":"ship","category":"Kolonisationsschiffe","order":21,"knownDataDate":"20260927"},{"id":"ICOL","name":"ICOL","type":"ship","category":"Kolonisationsschiffe","order":22,"knownDataDate":"20260927"},{"id":"GCOL","name":"GCOL","type":"ship","category":"Kolonisationsschiffe","order":23,"knownDataDate":"20260927"},{"id":"ASCS","name":"ASCS","type":"ship","category":"Kolonisationsschiffe","order":24,"knownDataDate":"20260927"},{"id":"LACS","name":"LACS","type":"ship","category":"Kolonisationsschiffe","order":25,"knownDataDate":"20260927"},{"id":"IACS","name":"IACS","type":"ship","category":"Kolonisationsschiffe","order":26,"knownDataDate":"20260927"},{"id":"WADR","name":"WADR","type":"ship","category":"Jagdschiffe","order":27,"knownDataDate":"20260927"},{"id":"LFGT","name":"LFGT","type":"ship","category":"Jagdschiffe","order":28,"knownDataDate":"20260927"},{"id":"SFGT","name":"SFGT","type":"ship","category":"Jagdschiffe","order":29,"knownDataDate":"20260927"},{"id":"HFGT","name":"HFGT","type":"ship","category":"Jagdschiffe","order":30,"knownDataDate":"20260927"},{"id":"PFGT","name":"PFGT","type":"ship","category":"Jagdschiffe","order":31,"knownDataDate":"20260927"},{"id":"PLFG","name":"PLFG","type":"ship","category":"Jagdschiffe","order":32,"knownDataDate":"20260927"},{"id":"RKDR","name":"RKDR","type":"ship","category":"Jagdschiffe","order":33,"knownDataDate":"20260927"},{"id":"AFGT","name":"AFGT","type":"ship","category":"Jagdschiffe","order":34,"knownDataDate":"20260927"},{"id":"AIDC","name":"AIDC","type":"ship","category":"Jagdschiffe","order":35,"knownDataDate":"20260927"},{"id":"CORV","name":"CORV","type":"ship","category":"Kampfschiffe","order":36,"knownDataDate":"20260927"},{"id":"MSFR","name":"MSFR","type":"ship","category":"Kampfschiffe","order":37,"knownDataDate":"20260927"},{"id":"DSTR","name":"DSTR","type":"ship","category":"Kampfschiffe","order":38,"knownDataDate":"20260927"},{"id":"ACRS","name":"ACRS","type":"ship","category":"Kampfschiffe","order":39,"knownDataDate":"20260927"},{"id":"DNGT","name":"DNGT","type":"ship","category":"Kampfschiffe","order":40,"knownDataDate":"20260927"},{"id":"FBCR","name":"FBCR","type":"ship","category":"Kampfschiffe","order":41,"knownDataDate":"20260927"},{"id":"BTST","name":"BTST","type":"ship","category":"Kampfschiffe","order":42,"knownDataDate":"20260927"},{"id":"DTST","name":"DTST","type":"ship","category":"Kampfschiffe","order":43,"knownDataDate":"20260927"},{"id":"PCOR","name":"PCOR","type":"ship","category":"Kampfschiffe","order":44,"knownDataDate":"20260927"},{"id":"RBCR","name":"RBCR","type":"ship","category":"Kampfschiffe","order":45,"knownDataDate":"20260927"},{"id":"ABAT","name":"ABAT","type":"ship","category":"Kampfschiffe","order":46,"knownDataDate":"20260927"},{"id":"LBOM","name":"LBOM","type":"ship","category":"Bomber","order":47,"knownDataDate":"20260927"},{"id":"SBOM","name":"SBOM","type":"ship","category":"Bomber","order":48,"knownDataDate":"20260927"},{"id":"HBOM","name":"HBOM","type":"ship","category":"Bomber","order":49,"knownDataDate":"20260927"},{"id":"ABOM","name":"ABOM","type":"ship","category":"Bomber","order":50,"knownDataDate":"20260927"},{"id":"PBOM","name":"PBOM","type":"ship","category":"Bomber","order":51,"knownDataDate":"20260927"},{"id":"RLBO","name":"RLBO","type":"ship","category":"Bomber","order":52,"knownDataDate":"20260927"},{"id":"ALBO","name":"ALBO","type":"ship","category":"Bomber","order":53,"knownDataDate":"20260927"},{"id":"ACRM","name":"ACRM","type":"ship","category":"Bomber","order":54,"knownDataDate":"20260927"},{"id":"PFLS","name":"PFLS","type":"ship","category":"Flaggschiffe","order":55,"knownDataDate":"20260927"},{"id":"SFLS","name":"SFLS","type":"ship","category":"Flaggschiffe","order":56,"knownDataDate":"20260927"},{"id":"QFLS","name":"QFLS","type":"ship","category":"Flaggschiffe","order":57,"knownDataDate":"20260927"},{"id":"HFLS","name":"HFLS","type":"ship","category":"Flaggschiffe","order":58,"knownDataDate":"20260927"},{"id":"WFLS","name":"WFLS","type":"ship","category":"Flaggschiffe","order":59,"knownDataDate":"20260927"},{"id":"BFLS","name":"BFLS","type":"ship","category":"Flaggschiffe","order":60,"knownDataDate":"20260927"},{"id":"IFLS","name":"IFLS","type":"ship","category":"Flaggschiffe","order":61,"knownDataDate":"20260927"},{"id":"PLFL","name":"PLFL","type":"ship","category":"Flaggschiffe","order":62,"knownDataDate":"20260927"},{"id":"RFLS","name":"RFLS","type":"ship","category":"Flaggschiffe","order":63,"knownDataDate":"20260927"},{"id":"AFLS","name":"AFLS","type":"ship","category":"Flaggschiffe","order":64,"knownDataDate":"20260927"},{"id":"PRCY","name":"PRCY","type":"ship","category":"Fabrikschiffe","order":65,"knownDataDate":"20260927"},{"id":"PMIV","name":"PMIV","type":"ship","category":"Fabrikschiffe","order":66,"knownDataDate":"20260927"},{"id":"RCYC","name":"RCYC","type":"ship","category":"Fabrikschiffe","order":67,"knownDataDate":"20260927"},{"id":"MIVE","name":"MIVE","type":"ship","category":"Fabrikschiffe","order":68,"knownDataDate":"20260927"},{"id":"RFVE","name":"RFVE","type":"ship","category":"Fabrikschiffe","order":69,"knownDataDate":"20260927"},{"id":"LEVE","name":"LEVE","type":"ship","category":"Fabrikschiffe","order":70,"knownDataDate":"20260927"},{"id":"CNSV","name":"CNSV","type":"ship","category":"Fabrikschiffe","order":71,"knownDataDate":"20260927"},{"id":"ICSV","name":"ICSV","type":"ship","category":"Fabrikschiffe","order":72,"knownDataDate":"20260927"},{"id":"RRFV","name":"RRFV","type":"ship","category":"Fabrikschiffe","order":73,"knownDataDate":"20260927"},{"id":"ARCY","name":"ARCY","type":"ship","category":"Fabrikschiffe","order":74,"knownDataDate":"20260927"},{"id":"AMIV","name":"AMIV","type":"ship","category":"Fabrikschiffe","order":75,"knownDataDate":"20260927"},{"id":"HGBC","name":"HGBC","type":"ship","category":"Spezialschiffe","order":76,"knownDataDate":"20260927"},{"id":"SMSW","name":"SMSW","type":"ship","category":"Spezialschiffe","order":77,"knownDataDate":"20260927"},{"id":"LMSW","name":"LMSW","type":"ship","category":"Spezialschiffe","order":78,"knownDataDate":"20260927"},{"id":"EXCW","name":"EXCW","type":"ship","category":"Spezialschiffe","order":79,"knownDataDate":"20260927"},{"id":"IXCW","name":"IXCW","type":"ship","category":"Spezialschiffe","order":80,"knownDataDate":"20260927"},{"id":"FLDP","name":"FLDP","type":"ship","category":"Spezialschiffe","order":81,"knownDataDate":"20260927"},{"id":"SBTR","name":"SBTR","type":"ship","category":"Spezialschiffe","order":82,"knownDataDate":"20260927"},{"id":"LBTR","name":"LBTR","type":"ship","category":"Spezialschiffe","order":83,"knownDataDate":"20260927"},{"id":"IBTR","name":"IBTR","type":"ship","category":"Spezialschiffe","order":84,"knownDataDate":"20260927"},{"id":"ALTM","name":"ALTM","type":"ship","category":"Spezialschiffe","order":85,"knownDataDate":"20260927"},{"id":"ACIP","name":"ACIP","type":"ship","category":"Spezialschiffe","order":86,"knownDataDate":"20260927"},{"id":"AACI","name":"AACI","type":"ship","category":"Spezialschiffe","order":87,"knownDataDate":"20260927"},{"id":"ASPM","name":"ASPM","type":"ship","category":"Spezialschiffe","order":88,"knownDataDate":"20260927"},{"id":"PTRN","name":"PTRN","type":"ship","category":"Transportschiffe","order":89,"knownDataDate":"20260927"},{"id":"STRN","name":"STRN","type":"ship","category":"Transportschiffe","order":90,"knownDataDate":"20260927"},{"id":"LTRN","name":"LTRN","type":"ship","category":"Transportschiffe","order":91,"knownDataDate":"20260927"},{"id":"HTRN","name":"HTRN","type":"ship","category":"Transportschiffe","order":92,"knownDataDate":"20260927"},{"id":"GTRN","name":"GTRN","type":"ship","category":"Transportschiffe","order":93,"knownDataDate":"20260927"},{"id":"ITRN","name":"ITRN","type":"ship","category":"Transportschiffe","order":94,"knownDataDate":"20260927"},{"id":"FROR","name":"FROR","type":"ship","category":"Transportschiffe","order":95,"knownDataDate":"20260927"},{"id":"RTRN","name":"RTRN","type":"ship","category":"Transportschiffe","order":96,"knownDataDate":"20260927"},{"id":"ATRN","name":"ATRN","type":"ship","category":"Transportschiffe","order":97,"knownDataDate":"20260927"},{"id":"PTNK","name":"PTNK","type":"ship","category":"Tankschiffe","order":98,"knownDataDate":"20260927"},{"id":"STNK","name":"STNK","type":"ship","category":"Tankschiffe","order":99,"knownDataDate":"20260927"},{"id":"LTNK","name":"LTNK","type":"ship","category":"Tankschiffe","order":100,"knownDataDate":"20260927"},{"id":"HTNK","name":"HTNK","type":"ship","category":"Tankschiffe","order":101,"knownDataDate":"20260927"},{"id":"ITNK","name":"ITNK","type":"ship","category":"Tankschiffe","order":102,"knownDataDate":"20260927"},{"id":"ATNK","name":"ATNK","type":"ship","category":"Tankschiffe","order":103,"knownDataDate":"20260927"},{"id":"SCAR","name":"SCAR","type":"ship","category":"TrÃ¤gerschiffe","order":104,"knownDataDate":"20260927"},{"id":"FCAR","name":"FCAR","type":"ship","category":"TrÃ¤gerschiffe","order":105,"knownDataDate":"20260927"},{"id":"ACAR","name":"ACAR","type":"ship","category":"TrÃ¤gerschiffe","order":106,"knownDataDate":"20260927"},{"id":"ICAR","name":"ICAR","type":"ship","category":"TrÃ¤gerschiffe","order":107,"knownDataDate":"20260927"},{"id":"ALCR","name":"ALCR","type":"ship","category":"TrÃ¤gerschiffe","order":108,"knownDataDate":"20260927"},{"id":"PLDC","name":"PLDC","type":"ship","category":"Truppentransporter","order":109,"knownDataDate":"20260927"},{"id":"STRT","name":"STRT","type":"ship","category":"Truppentransporter","order":110,"knownDataDate":"20260927"},{"id":"LTRT","name":"LTRT","type":"ship","category":"Truppentransporter","order":111,"knownDataDate":"20260927"},{"id":"HTRT","name":"HTRT","type":"ship","category":"Truppentransporter","order":112,"knownDataDate":"20260927"},{"id":"ITRT","name":"ITRT","type":"ship","category":"Truppentransporter","order":113,"knownDataDate":"20260927"},{"id":"ATRT","name":"ATRT","type":"ship","category":"Truppentransporter","order":114,"knownDataDate":"20260927"},{"id":"SWSD","name":"SWSD","type":"ship","category":"Schwarm","order":115,"knownDataDate":"20260927"},{"id":"SWFS","name":"SWFS","type":"ship","category":"Schwarm","order":116,"knownDataDate":"20260927"},{"id":"SWAD","name":"SWAD","type":"ship","category":"Schwarm","order":117,"knownDataDate":"20260927"},{"id":"SWFG","name":"SWFG","type":"ship","category":"Schwarm","order":118,"knownDataDate":"20260927"},{"id":"SWBO","name":"SWBO","type":"ship","category":"Schwarm","order":119,"knownDataDate":"20260927"},{"id":"SWBS","name":"SWBS","type":"ship","category":"Schwarm","order":120,"knownDataDate":"20260927"},{"id":"SWIS","name":"SWIS","type":"ship","category":"Schwarm","order":121,"knownDataDate":"20260927"},{"id":"SWCO","name":"SWCO","type":"ship","category":"Schwarm","order":122,"knownDataDate":"20260927"},{"id":"MSTU","name":"MSTU","type":"defense","category":"Planetarverteidigung","order":123,"knownDataDate":"20260927"},{"id":"LLTU","name":"LLTU","type":"defense","category":"Planetarverteidigung","order":124,"knownDataDate":"20260927"},{"id":"HLTU","name":"HLTU","type":"defense","category":"Planetarverteidigung","order":125,"knownDataDate":"20260927"},{"id":"IOTU","name":"IOTU","type":"defense","category":"Planetarverteidigung","order":126,"knownDataDate":"20260927"},{"id":"SITU","name":"SITU","type":"defense","category":"Planetarverteidigung","order":127,"knownDataDate":"20260927"},{"id":"PLTU","name":"PLTU","type":"defense","category":"Planetarverteidigung","order":128,"knownDataDate":"20260927"},{"id":"APTU","name":"APTU","type":"defense","category":"Planetarverteidigung","order":129,"knownDataDate":"20260927"},{"id":"PTTU","name":"PTTU","type":"defense","category":"Planetarverteidigung","order":130,"knownDataDate":"20260927"},{"id":"FLTU","name":"FLTU","type":"defense","category":"Festungsverteidigung","order":131,"knownDataDate":"20260927"},{"id":"FHML","name":"FHML","type":"defense","category":"Festungsverteidigung","order":132,"knownDataDate":"20260927"},{"id":"FIOT","name":"FIOT","type":"defense","category":"Festungsverteidigung","order":133,"knownDataDate":"20260927"},{"id":"FPTT","name":"FPTT","type":"defense","category":"Festungsverteidigung","order":134,"knownDataDate":"20260927"},{"id":"LMDU","name":"LMDU","type":"defense","category":"Mutterschiffverteidigung","order":135,"knownDataDate":"20260927"},{"id":"MMDU","name":"MMDU","type":"defense","category":"Mutterschiffverteidigung","order":136,"knownDataDate":"20260927"},{"id":"HMDU","name":"HMDU","type":"defense","category":"Mutterschiffverteidigung","order":137,"knownDataDate":"20260927"},{"id":"SMDU","name":"SMDU","type":"defense","category":"Mutterschiffverteidigung","order":138,"knownDataDate":"20260927"},{"id":"SHDU","name":"SHDU","type":"defense","category":"Mutterschiffverteidigung","order":139,"knownDataDate":"20260927"},{"id":"MSSA","name":"MSSA","type":"defense","category":"Orbitalverteidigung","order":140,"knownDataDate":"20260927"},{"id":"LLSA","name":"LLSA","type":"defense","category":"Orbitalverteidigung","order":141,"knownDataDate":"20260927"},{"id":"HLSA","name":"HLSA","type":"defense","category":"Orbitalverteidigung","order":142,"knownDataDate":"20260927"},{"id":"IOSA","name":"IOSA","type":"defense","category":"Orbitalverteidigung","order":143,"knownDataDate":"20260927"},{"id":"SISA","name":"SISA","type":"defense","category":"Orbitalverteidigung","order":144,"knownDataDate":"20260927"},{"id":"PLSA","name":"PLSA","type":"defense","category":"Orbitalverteidigung","order":145,"knownDataDate":"20260927"},{"id":"APSA","name":"APSA","type":"defense","category":"Orbitalverteidigung","order":146,"knownDataDate":"20260927"},{"id":"PTSA","name":"PTSA","type":"defense","category":"Orbitalverteidigung","order":147,"knownDataDate":"20260927"},{"id":"AMSA","name":"AMSA","type":"defense","category":"Orbitalverteidigung","order":148,"knownDataDate":"20260927"},{"id":"DISA","name":"DISA","type":"defense","category":"Orbitalverteidigung","order":149,"knownDataDate":"20260927"},{"id":"GLRD","name":"GLRD","type":"defense","category":"Orbitalverteidigung","order":150,"knownDataDate":"20260927"},{"id":"GDFM","name":"GDFM","type":"defense","category":"Orbitalverteidigung","order":151,"knownDataDate":"20260927"},{"id":"GCTS","name":"GCTS","type":"defense","category":"Orbitalverteidigung","order":152,"knownDataDate":"20260927"},{"id":"LNMN","name":"LNMN","type":"defense","category":"Raumminen","order":153,"knownDataDate":"20260927"},{"id":"SCMN","name":"SCMN","type":"defense","category":"Raumminen","order":154,"knownDataDate":"20260927"},{"id":"MCMN","name":"MCMN","type":"defense","category":"Raumminen","order":155,"knownDataDate":"20260927"},{"id":"LCMN","name":"LCMN","type":"defense","category":"Raumminen","order":156,"knownDataDate":"20260927"},{"id":"SFMN","name":"SFMN","type":"defense","category":"Raumminen","order":157,"knownDataDate":"20260927"},{"id":"MFMN","name":"MFMN","type":"defense","category":"Raumminen","order":158,"knownDataDate":"20260927"},{"id":"LFMN","name":"LFMN","type":"defense","category":"Raumminen","order":159,"knownDataDate":"20260927"},{"id":"SAMN","name":"SAMN","type":"defense","category":"Raumminen","order":160,"knownDataDate":"20260927"},{"id":"MAMN","name":"MAMN","type":"defense","category":"Raumminen","order":161,"knownDataDate":"20260927"},{"id":"LAMN","name":"LAMN","type":"defense","category":"Raumminen","order":162,"knownDataDate":"20260927"},{"id":"SWMD","name":"SWMD","type":"defense","category":"Schwarm","order":163,"knownDataDate":"20260927"},{"id":"SWBD","name":"SWBD","type":"defense","category":"Schwarm","order":164,"knownDataDate":"20260927"},{"id":"SWPD","name":"SWPD","type":"defense","category":"Schwarm","order":165,"knownDataDate":"20260927"}];

    function baueStanZielkatalog(aktuell, versionen, bisher) {
        const katalog = new Map();
        function fuegeHinzu(daten) {
            if (!daten || !Array.isArray(daten.objects)) return;
            daten.objects.forEach(function (o) {
                if (!o || !o.id || !o.type) return;
                katalog.set(o.type + ':' + String(o.id).toUpperCase(), Object.assign({}, o, {
                    knownDataDate: String(o.knownDataDate || daten.dataDate || '')
                }));
            });
        }
        fuegeHinzu({ objects: HASA_STAN_BASISZIELE, dataDate: "20260927" });
        fuegeHinzu(bisher);
        (Array.isArray(versionen) ? versionen : []).forEach(fuegeHinzu);
        // Aktuelle Angaben haben immer Vorrang vor jedem historischen Wert.
        fuegeHinzu(aktuell);
        const aktuellKeys = new Set((aktuell && aktuell.objects || []).map(o => o.type + ':' + String(o.id).toUpperCase()));
        const objects = Array.from(katalog.entries()).map(function ([key, o]) {
            return Object.assign({}, o, { historical: !aktuellKeys.has(key) });
        });
        return Object.assign({}, aktuell, { objects, historicalCount: objects.filter(o => o.historical).length });
    }

    function ergaenzeStanZielkatalog(aktuell) {
        const bisher = laden(STORAGE_STAN_ZIELKATALOG, null);
        const katalog = baueStanZielkatalog(aktuell, laden(STORAGE_STAN_VERSIONEN, []), {objects: [].concat(
            (ladenKlassisch(STORAGE_STAN_ZIELKATALOG, null) || {}).objects || [], (bisher || {}).objects || [])});
        // Eigener Katalog: aktuelle XML und Versionshistorie werden nicht umgeschrieben.
        const dauerhaft = { objects: katalog.objects };
        if (JSON.stringify(bisher) !== JSON.stringify(dauerhaft)) speichern(STORAGE_STAN_ZIELKATALOG, dauerhaft);
        return katalog;
    }

    function waehleNeuestenStanBestand(kandidaten) {
        return kandidaten.filter(istNutzbarerStanBestand).sort(function(a,b) {
            const datumA = /^20\d{6}$/.test(a.dataDate || '') ? a.dataDate : '';
            const datumB = /^20\d{6}$/.test(b.dataDate || '') ? b.dataDate : '';
            return datumB.localeCompare(datumA) || (Number(b.importedAt)||0)-(Number(a.importedAt)||0);
        })[0] || null;
    }

    let HAA_STAN_KATALOG_CACHE = null;
    function stanKatalogSignatur() {
        return JSON.stringify([
            laden(STORAGE_STAN_STAMMDATEN, null), laden(STORAGE_STAN_VERSIONEN, []),
            ladenKlassisch(STORAGE_STAN_STAMMDATEN, null), ladenKlassisch(STORAGE_STAN_VERSIONEN, []),
            laden(STORAGE_STAN_ZIELKATALOG, null), ladenKlassisch(STORAGE_STAN_ZIELKATALOG, null)
        ]);
    }
    function ladeStanBestandMitFallback() {
        const signature = stanKatalogSignatur();
        if (HAA_STAN_KATALOG_CACHE && HAA_STAN_KATALOG_CACHE.signature === signature) return HAA_STAN_KATALOG_CACHE.value;
        const value = ermittleStanBestandMitFallback();
        // Only cache complete catalogues. Asynchronous initial imports must keep retrying.
        HAA_STAN_KATALOG_CACHE = value ? { signature: stanKatalogSignatur(), value } : null;
        return value;
    }
    function ermittleStanBestandMitFallback() {
        const aktuell = laden(STORAGE_STAN_STAMMDATEN, null);
        const historie = laden(STORAGE_STAN_VERSIONEN, []);
        const klassisch = ladenKlassisch(STORAGE_STAN_STAMMDATEN, null);
        const alteHistorie = ladenKlassisch(STORAGE_STAN_VERSIONEN, []);
        const bester = waehleNeuestenStanBestand([aktuell, klassisch].concat(
            Array.isArray(historie) ? historie : [], Array.isArray(alteHistorie) ? alteHistorie : []));
        if (bester) {
            if (JSON.stringify(aktuell) !== JSON.stringify(bester)) speichern(STORAGE_STAN_STAMMDATEN, bester);
            return ergaenzeStanZielkatalog(bester);
        }
        ladeTechTreeBasisstand();
        return null;
    }

    function vergleicheStanVersionen(alt, neu) {
        const altMap = {};
        const neuMap = {};
        (alt && alt.objects || []).forEach(function (o) { altMap[o.type + ':' + o.id] = o; });
        (neu && neu.objects || []).forEach(function (o) { neuMap[o.type + ':' + o.id] = o; });
        const added = Object.keys(neuMap).filter(function (k) { return !altMap[k]; }).map(function (k) { return neuMap[k]; });
        const missing = Object.keys(altMap).filter(function (k) { return !neuMap[k]; }).map(function (k) { return altMap[k]; });
        const changed = Object.keys(neuMap).filter(function (k) {
            return altMap[k] && (String(altMap[k].category) !== String(neuMap[k].category) || Number(altMap[k].maxLevel) !== Number(neuMap[k].maxLevel));
        }).map(function (k) { return { before: altMap[k], after: neuMap[k] }; });
        return { added: added, missing: missing, changed: changed };
    }

    function importiereStanDatei(datei) {
        if (!datei) return Promise.reject(new Error('Keine Datei ausgewählt.'));
        speichern(STORAGE_STAN_STATUS, { state: 'loading', message: 'STAN-Datei wird geprüft …', at: Date.now() });
        baueBox();
        return datei.text().then(function (inhalt) {
            const daten = parseStanXml(inhalt, datei.name);
            const alt = laden(STORAGE_STAN_STAMMDATEN, null);
            const delta = vergleicheStanVersionen(alt, daten);
            const versionen = laden(STORAGE_STAN_VERSIONEN, []);
            const liste = Array.isArray(versionen) ? versionen : [];
            liste.push({ dataDate: daten.dataDate, fileName: daten.fileName, importedAt: daten.importedAt, objects: daten.objects, delta: delta });
            speichern(STORAGE_STAN_VERSIONEN, liste.slice(-12));
            speichern(STORAGE_STAN_STAMMDATEN, daten);
            speichern(STORAGE_STAN_STATUS, {
                state: 'ok',
                message: daten.objects.length + ' Objekte gespeichert · +' + delta.added.length + ' neu · ' + delta.changed.length + ' geändert · ' + delta.missing.length + ' fehlen im neuen Stand (nicht gelöscht).' + (daten.importWarning ? ' ' + daten.importWarning : ''),
                at: Date.now(), dataDate: daten.dataDate, fileName: daten.fileName
            });
            return daten;
        }).catch(function (e) {
            speichern(STORAGE_STAN_STATUS, { state: 'error', message: 'STAN-Datei nicht importiert: ' + String(e && e.message || e), at: Date.now() });
            throw e;
        }).finally(baueBox);
    }

    function stanAktualitaet(daten) {
        if (daten && daten.source === 'stored-version-fallback') {
            return { state: 'yellow', text: 'letzter gespeicherter STAN-Bestand aktiv' };
        }
        if (daten && daten.source === 'techtree-fallback') {
            return { state: 'yellow', text: 'Community-TechTree als automatischer Basisstand aktiv' };
        }
        if (!daten || !daten.dataDate || !/^20\d{6}$/.test(daten.dataDate)) return { state: 'red', text: 'kein gültiger STAN-Datenstand' };
        const y = Number(daten.dataDate.slice(0,4));
        const m = Number(daten.dataDate.slice(4,6)) - 1;
        const d = Number(daten.dataDate.slice(6,8));
        const stand = new Date(y,m,d,12,0,0,0);
        const naechster = new Date(stand.getTime() + STAN_RHYTHMUS_TAGE * 86400000);
        const jetzt = new Date();
        if (jetzt < naechster) return { state: 'green', text: 'Gespeicherter STAN-Bestand aktiv' };
        const tage = Math.floor((jetzt - naechster) / 86400000);
        if (tage <= 1) return { state: 'yellow', text: 'Letzter gültiger Stand bleibt aktiv' };
        return { state: 'yellow', text: 'Letzter gültiger Stand bleibt aktiv · neuere XML kann bei Bedarf eingelesen werden' };
    }

    function ladeStanAuswahl() {
        const a = laden(STORAGE_STAN_AUSWAHL, null);
        return a && typeof a === 'object' ? a : null;
    }

    function techTreeDebugZeile(debug, text) {
        if (!Array.isArray(debug)) return;
        debug.push(String(text));
        if (debug.length > 1200) debug.shift();
    }


    // ===== [HASA-25] Forschungsplanung und Zielwege =====
    function waehleVoraussetzungenBisStufe(objekt, zielStufe, debug, tiefe) {
        const grenze = Math.max(1, Number(zielStufe) || 1);
        const proId = {};
        const einzug = '  '.repeat(Math.max(0, Number(tiefe) || 0));
        const objektId = objekt && objekt.id || '?';
        const objektName = objekt && objekt.name || objektId;
        const roh = (objekt && objekt.requirements || []);

        techTreeDebugZeile(debug, einzug + 'AUSWAHL ' + objektName + ' [' + objektId + '] bis Stufe ' + grenze + ' · Rohdaten: ' + roh.length);

        roh.forEach(function (req, index) {
            const giltAb = Math.max(1, Number(req.appliesToLevel) || 1);
            const key = req.id || normalisiereTechTreeName(req.name);
            const beschreibung = (req.name || req.id || '?') + ' [' + (req.id || '?') + '] benötigt ' + Number(req.level || 0) + ' · gilt ab Objektstufe ' + giltAb;

            if (giltAb > grenze) {
                techTreeDebugZeile(debug, einzug + '  − VERWORFEN #' + (index + 1) + ': ' + beschreibung + ' (liegt oberhalb der Zielstufe ' + grenze + ')');
                return;
            }

            const alt = proId[key];
            if (!alt) {
                proId[key] = Object.assign({}, req, { appliesToLevel: giltAb });
                techTreeDebugZeile(debug, einzug + '  + ÜBERNOMMEN #' + (index + 1) + ': ' + beschreibung + ' (erste passende Forderung)');
                return;
            }

            if (Number(req.level) > Number(alt.level)) {
                techTreeDebugZeile(debug, einzug + '  ~ ERSETZT #' + (index + 1) + ': ' + beschreibung + ' (höher als zuvor benötigt ' + Number(alt.level || 0) + ', bisher galt ab ' + Number(alt.appliesToLevel || 1) + ')');
                proId[key] = Object.assign({}, req, { appliesToLevel: giltAb });
            } else {
                techTreeDebugZeile(debug, einzug + '  = BEHALTEN #' + (index + 1) + ': ' + beschreibung + ' (vorhandene Forderung benötigt bereits ' + Number(alt.level || 0) + ')');
            }
        });

        const ausgewaehlt = Object.values(proId);
        techTreeDebugZeile(debug, einzug + 'ERGEBNIS AUSWAHL ' + objektName + ': ' + ausgewaehlt.length + ' Voraussetzung(en)');
        return ausgewaehlt;
    }

    function sammleTechTreeAnforderungen(graph, zielId, zielStufe) {
        const debug = [];
        const result = new Map();
        const besuchteStufen = new Map();
        function besuche(id, level, pfad) {
            if (pfad.includes(id)) { debug.push('Zyklus gestoppt: ' + pfad.concat(id).join(' → ')); return; }
            if ((besuchteStufen.get(id) || 0) >= level) return;
            besuchteStufen.set(id, level);
            const objekt = graph && graph[id];
            if (!objekt) { debug.push('Noch nicht geladen: ' + id + ' Stufe ' + level); return; }
            waehleVoraussetzungenBisStufe(objekt, level, debug, pfad.length).forEach(function (roh) {
                const rid = String(roh.id || '').toUpperCase();
                const typ = ermittleTechTreeTypAusStan(rid, roh.name);
                const req = Object.assign({}, roh, { id: rid, type: typ !== 'unknown' ? typ :
                    (HASA_SICHERE_FORSCHUNGS_IDS.has(rid) ? 'research' : roh.type || ermittleTechTreeTypAusIdUndName(rid, roh.name)) });
                const key = rid || normalisiereTechTreeName(req.name);
                const alt = result.get(key);
                const ursprung = id + ' ' + level;
                if (!alt) result.set(key, Object.assign(req, { direkt: pfad.length === 0, fuer: [ursprung] }));
                else {
                    alt.level = Math.max(Number(alt.level), Number(req.level));
                    alt.direkt = alt.direkt || pfad.length === 0;
                    if (!alt.fuer.includes(ursprung)) alt.fuer.push(ursprung);
                }
                if (!ermittleErfuellungsstand(req).erledigt) besuche(rid, Number(req.level), pfad.concat(id));
            });
        }
        besuche(zielId, Math.max(1, Number(zielStufe) || 1), []);
        speichern(STORAGE_TECHTREE_DEBUG, { at: Date.now(), zielId, zielStufe, lines: debug });
        return Array.from(result.values());
    }

    async function importiereTechTreeZiel(zielId, zielStufe, erzwingen) {
        const id = String(zielId || 'CCOL').trim().toUpperCase();
        const grenze = Math.max(1, Number(zielStufe) || 1);
        let graph = laden(STORAGE_TECHTREE_GRAPH, {});
        graph = graph && typeof graph === 'object' && !Array.isArray(graph) ? graph : {};

        speichern(STORAGE_TECHTREE_STATUS, {
            state: 'loading',
            message: id + ' – direkte Mindestanforderungen werden gelesen …',
            id: id,
            at: Date.now()
        });
        baueBox();

        try {
            const geladen = new Set();
            const verarbeitet = new Map();
            const probleme = [];
            async function ladeZweig(oid, level, pfad) {
                if (pfad.includes(oid)) return;
                if ((verarbeitet.get(oid) || 0) >= level) return;
                verarbeitet.set(oid, level);
                if (!geladen.has(oid)) {
                    if (geladen.size >= 200) { probleme.push('Ladegrenze erreicht'); return; }
                    geladen.add(oid);
                    try {
                        const html = await techTreeRequest(TECHTREE_BASIS_URL + encodeURIComponent(oid.toLowerCase()));
                        graph[oid] = parseTechTreeObjekt(html, oid);
                    } catch (e) { probleme.push(oid + ': ' + String(e.message || e)); return; }
                }
                if (!graph[oid]) return;
                for (const req of waehleVoraussetzungenBisStufe(graph[oid], level)) {
                    const rid = String(req.id || '').toUpperCase();
                    if (rid && !ermittleErfuellungsstand(req).erledigt) await ladeZweig(rid, Number(req.level), pfad.concat(oid));
                }
            }
            await ladeZweig(id, grenze, []);
            if (!graph[id]) throw new Error(probleme.join(' · ') || 'Ziel nicht lesbar');
            const objekt = graph[id];
            speichern(STORAGE_TECHTREE_GRAPH, graph);

            const anforderungen = sammleTechTreeAnforderungen(graph, id, grenze);
            if (!anforderungen.length) {
                const roh = objekt && Array.isArray(objekt.requirements) ? objekt.requirements : [];
                if (roh.length) {
                    speichern(STORAGE_TECHTREE_STATUS, {
                        state: probleme.length ? 'error' : 'ok',
                        message: 'Für Zielstufe ' + grenze + ' keine zusätzlichen Mindestanforderungen.' + (probleme.length ? ' Unvollständig: ' + probleme.join(' · ') : ''),
                        id: id,
                        at: Date.now()
                    });
                    return objekt;
                }
                speichern(STORAGE_TECHTREE_STATUS, { state: 'ok', message: 'Keine Voraussetzungen gemeldet; Zielstufe ' + grenze + '.', id, at: Date.now() });
                return objekt;
            }

            const offen = anforderungen.filter(function (req) {
                return !ermittleErfuellungsstand(req).erledigt;
            });

            speichern(STORAGE_TECHTREE_STATUS, {
                state: probleme.length ? 'error' : 'ok',
                message: anforderungen.length + ' direkte und sekundäre Voraussetzungen · ' +
                         offen.length + ' davon offen.' + (probleme.length ? ' Unvollständig: ' + probleme.join(' · ') : ''),
                id: id,
                at: Date.now()
            });
            return objekt;
        } catch (fehler) {
            speichern(STORAGE_TECHTREE_STATUS, {
                state: 'error',
                message: String(fehler && fehler.message ? fehler.message : fehler),
                id: id,
                at: Date.now()
            });
            throw fehler;
        } finally {
            baueBox();
        }
    }

    function aktivierePlanStatusSticky() {
        const box = document.getElementById('haa-box') || document.querySelector('[id^="haa"]');
        if (!box) return;
        const checkboxen = Array.from(box.querySelectorAll('input[type="checkbox"]'));
        const checkbox = checkboxen.find(cb => ((cb.closest('label') || cb.parentElement)?.textContent || '').includes('vollständige Ansicht'));
        if (!checkbox) return;
        const label = checkbox.closest('label') || checkbox.parentElement;
        const host = label && label.parentElement;
        if (!host || host.dataset.hasaStickyPlanstatus === '1') return;
        host.dataset.hasaStickyPlanstatus = '1';
        host.style.position = 'sticky'; host.style.top = '0'; host.style.zIndex = '20'; host.style.background = '#18140f';
    }

    function aktivierePlanlistenKlappung() {
        const box = document.getElementById('haa-box') || document.querySelector('[id^="haa"]');
        if (!box) return;

        const all = Array.from(box.querySelectorAll('div'));
        const liste = all.find(function (el) {
            if (el.dataset && el.dataset.hasaPlanListe === '1') return false;
            const t = (el.textContent || '');
            const own = Array.from(el.children || []).map(function(c){ return c.textContent || ''; }).join(' ');
            return t.indexOf('benötigt') >= 0 &&
                   (t.indexOf('Hyperraumtechnik') >= 0 || t.indexOf('Flottentechnik') >= 0) &&
                   el.querySelectorAll('div').length >= 2 &&
                   el.querySelectorAll('button').length <= 2;
        });
        if (!liste || !liste.parentNode) return;
        if (liste.previousElementSibling && liste.previousElementSibling.classList &&
            liste.previousElementSibling.classList.contains('haa-plan-klapp-btn')) return;

        liste.dataset.hasaPlanListe = '1';
        const btn = document.createElement('button');
        btn.className = 'haa-plan-klapp-btn';
        btn.type = 'button';
        btn.style.cssText = 'font-size:11px;margin:4px 0 6px;padding:2px 7px;cursor:pointer;';
        const key = 'haa_planliste_eingeklappt';

        function setState(zu) {
            liste.style.display = zu ? 'none' : '';
            btn.textContent = zu ? '▸ Planliste anzeigen' : '▾ Planliste einklappen';
            speichern(key, !!zu);
        }
        btn.addEventListener('click', function(){ setState(liste.style.display !== 'none'); });
        liste.parentNode.insertBefore(btn, liste);
        setState(!!laden(key, false));
    }



    // Besiedelungsdauer ist von Bau- und Flugzeit getrennt.
    // Quelle: Kurts Discord-Ausschnitt vom 19.10.2026; Wiki derzeit nicht erreichbar.
    function kolonisationsTooltip(objekt) {
        if (!objekt || objekt.type !== 'ship') return '';
        const id = String(objekt.id || '').trim().toUpperCase();
        // Wiki-Tabelle von Kurt am 22.10.2026 übermittelt; reine Kolonisationszeit.
        const dauer = {
            SCOL: '3 Stunden',
            GRCO: '4 Stunden',
            CCOL: '7 Stunden',
            FCOL: '30 Minuten',
            LRCO: '9 Stunden',
            ICOL: '24 Stunden',
            GCOL: '4 Stunden',
            ASCS: '8 Stunden',
            LACS: '20 Stunden',
            IACS: '72 Stunden'
        };
        if (!Object.prototype.hasOwnProperty.call(dauer, id)) return '';
        return 'Besiedelungsdauer: ' + dauer[id] + ' (laut Wiki).\n'
            + 'Bau- und Flugzeit kommen zusätzlich hinzu.';
    }

    function hqPlanungsTooltip(objekt) {
        if (!objekt || objekt.type !== 'building' || String(objekt.id || '').trim().toUpperCase() !== 'HEADQUARTER') return '';
        const stand = ermittleErfuellungsstand({id:'HEADQUARTER',name:objekt.name,type:'building',level:1});
        const ziel = Number.isInteger(Number(objekt.level)) && Number(objekt.level) > 0 ? Number(objekt.level) : stand.aktuell === null ? null : stand.aktuell + 1;
        const hinweis = ziel === null ? 'Eigene HQ-Stufe noch nicht erfasst.' : hqAusbauTooltip(ziel, true);
        return [hinweis, 'Koloniepunkte nach HQ-Stufe: 1–7: 1 · 8–9: 2 · 10–11: 3 · 12–14: 4 · 15–16: 5 · 17–18: 6 · 19–21: 7 · 22–23: 8 · 24: 10.'].filter(Boolean).join('\n');
    }

    function baueStanNavigationHtml() {
        const daten = ladeStanBestandMitFallback();
        const status = laden(STORAGE_STAN_STATUS, null);
        const auswahl = ladeStanAuswahl();
        const auswahlOffen = !auswahl || laden(STORAGE_STAN_AUSWAHL_OFFEN, '0') === '1';
        let html = '<div class="haa-plan-kopf" style="margin-top:2px;position:sticky;top:0;z-index:30;background:#191612;padding-bottom:5px;">';

        html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">';
        html += '<b>Import & Datenbestand</b><button id="haa-stan-import" style="font-size:11px;">' + (daten ? 'XML-Datei aktualisieren' : 'STAN-XML einlesen') + '</button>';
        html += '<input id="haa-stan-datei" type="file" accept=".xml,text/xml,application/xml" style="display:none;"></div>';

        if (laden(STORAGE_TECHTREE_SPIELSTAND + '_neueinlesen', '')) html += '<div style="margin-top:4px;color:#FFD27C;font-size:11px;">Neueinlesen aktiv: Forschungs- und Gebäudeseiten besuchen. Bekannte Forschungen ohne eingelesene Stufe stehen auf 0.</div>';
        const aktuell = stanAktualitaet(daten);
        const aktuellFarbe = aktuell.state === 'green' ? '#7CFF7C' : aktuell.state === 'yellow' ? '#FFD27C' : '#FF8080';
        html += '<div style="margin-top:4px;color:' + aktuellFarbe + ';font-size:11px;">● ' + esc(aktuell.text) + (daten && daten.dataDate ? ' · Stand ' + esc(daten.dataDate) : '') + '</div>';
        if (status) html += '<div style="margin-top:3px;color:' + (status.state === 'error' ? '#FF8080' : status.state === 'ok' ? '#aaa' : '#FFD27C') + ';font-size:11px;">' + esc(status.message || '') + '</div>';
        if (!daten || !Array.isArray(daten.objects)) return html + '</div>';
        if (daten.historicalCount) html += '<div style="margin-top:4px;color:#FFD27C;font-size:11px;">Zielauswahl: ' + daten.objects.length + ' bekannte Objekte · davon ' + daten.historicalCount + ' nur aus älteren Datenständen. Voraussetzungen beim Planen neu lesen.</div>';

        html += '<div style="margin-top:8px;border-top:1px solid #555;padding-top:7px;">';
        if (auswahl) {
            html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">';
            html += '<div><span style="color:#aaa;font-size:11px;">Gewähltes Ziel</span><br><b title="' + esc([kolonisationsTooltip(auswahl), hqPlanungsTooltip(auswahl)].filter(Boolean).join('\n')) + '" style="color:#FFD27C;">' + esc(auswahl.name) + ' (' + esc(auswahl.id) + ')</b></div>';
            html += '<button id="haa-stan-auswahl-umschalten" style="font-size:11px;">' + (auswahlOffen ? 'Auswahl schließen' : 'Ziel ändern') + '</button>';
            html += '</div>';
        } else {
            html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><b style="color:#FFD27C;">Ziel auswählen</b></div>';
        }

        if (auswahlOffen) {
            const typen = ['building', 'research', 'ship', 'defense'];
            html += '<div id="haa-stan-explorer" style="margin-top:7px;">';
            typen.forEach(function (typ) {
                const gruppe = daten.objects.filter(function (o) {
                    return o.type === typ && !istStanExplorerKategorieAusgeblendet(o.category);
                }).sort(function (a,b) { return Number(a.order)-Number(b.order) || a.name.localeCompare(b.name,'de'); });
                if (!gruppe.length) return;

                const kategorien = [];
                const nachKategorie = {};
                gruppe.forEach(function (o) {
                    const kat = o.category || 'Ohne Untergruppe';
                    if (!nachKategorie[kat]) {
                        nachKategorie[kat] = [];
                        kategorien.push(kat);
                    }
                    nachKategorie[kat].push(o);
                });

                html += '<details class="haa-stan-hauptgruppe" style="margin:5px 0;border:1px solid #555;border-radius:3px;background:#211d18;">';
                html += '<summary style="padding:6px;cursor:pointer;color:#FFD27C;font-weight:bold;">' + techTreeTypSymbol(typ) + ' ' + esc(techTreeTypLabel(typ)) + ' <span style="color:#777;font-size:10px;">(' + gruppe.length + ')</span></summary>';
                html += '<div style="padding:0 6px 6px 14px;">';

                kategorien.forEach(function (kat) {
                    const objekte = nachKategorie[kat];
                    html += '<details class="haa-stan-untergruppe" style="margin:4px 0;border-left:2px solid #555;padding-left:5px;">';
                    html += '<summary style="padding:4px 2px;cursor:pointer;color:#ddd;font-weight:bold;">' + esc(kat) + ' <span style="color:#777;font-size:10px;">(' + objekte.length + ')</span></summary>';
                    html += '<div style="padding:2px 0 4px 5px;">';
                    objekte.forEach(function (o) {
                        const aktiv = auswahl && auswahl.id === o.id && auswahl.type === o.type;
                        html += '<button title="' + esc([kolonisationsTooltip(o), hqPlanungsTooltip(o)].filter(Boolean).join('\n')) + '" class="haa-stan-ziel" data-id="' + esc(o.id) + '" data-name="' + esc(o.name) + '" data-type="' + esc(o.type) + '" style="display:block;width:100%;text-align:left;margin:2px 0;padding:4px 6px;background:' + (aktiv ? '#4a402a' : '#2a251f') + ';color:' + (aktiv ? '#FFD27C' : '#fff') + ';border:1px solid #555;border-radius:2px;cursor:pointer;">' + esc(o.name) + ' (' + esc(o.id) + ')' + (o.historical ? ' <small style="color:#FFD27C;">[älterer Stand' + (o.knownDataDate ? ': ' + esc(o.knownDataDate) : '') + ']</small>' : '') + '</button>';
                    });
                    html += '</div></details>';
                });

                html += '</div></details>';
            });
            html += '</div>';
        }

        html += '</div></div>';
        return html;
    }

    // Rebuild from observations on each render. No artificial completion checkboxes,
    // no game actions, and no claim of a fastest resource/time schedule.
    function erstelleTechTreeZielweg(graph, ziel) {
        const steps=[], gaps=new Set(), done=new Set(), visiting=new Set();
        let budget=500;
        function visit(id, level, name, type) {
            id=String(id||'').toUpperCase();level=Number(level);
            if(!id || !Number.isInteger(level) || level<1 || level>999){gaps.add('Ungültige Zielstufe');return;}
            const req={id,name:name||id,type:type||ermittleTechTreeTypAusStan(id,name),level};
            if(req.type==='ship' || req.type==='defense'){
                gaps.add((name||id)+' · Stückzahl nicht aus sichtbarem Bauangebot ableitbar; Zielweg derzeit für Gebäude und Forschung');return;
            }
            const state=ermittleErfuellungsstand(req);
            if(state.erledigt)return;
            if(state.aktuell===null){gaps.add((name||id)+' · Ist-Stufe noch nicht erfasst');return;}
            const obj=graph && graph[id];
            if(!obj || !Array.isArray(obj.requirements)){gaps.add((name||id)+' · Voraussetzungen noch nicht gelesen');return;}
            for(let next=state.aktuell+1;next<=level;next++){
                const key=id+':'+next;if(done.has(key))continue;
                if(visiting.has(key)){gaps.add('Zyklus bei '+id+' '+next);return;}
                if(--budget<0){gaps.add('Schrittgrenze erreicht');return;}
                visiting.add(key);
                for(const dep of waehleVoraussetzungenBisStufe(obj,next)) {
                    const depId=String(dep.id||'').toUpperCase();
                    if(depId===id){gaps.add('Selbstbezug bei '+id);continue;}
                    visit(depId,Number(dep.level),dep.name,dep.type||ermittleTechTreeTypAusStan(depId,dep.name));
                }
                visiting.delete(key);done.add(key);
                steps.push({...req,level:next,running:state.running && Number(state.targetLevel)===next});
            }
        }
        if(ziel)visit(ziel.id,Number(ziel.level)||1,ziel.name,ziel.type);
        return {steps,gaps:[...gaps]};
    }
    function baueTechTreeZielwegHtml(graph,ziel) {
        const plan=erstelleTechTreeZielweg(graph,ziel);
        let html='<section class="haa-zielweg" style="margin:9px 0;padding:8px;border:1px solid #7caa75;border-radius:4px"><b>Dein Zielweg</b>';
        if(plan.gaps.length){
            html+='<p style="color:#facc15">Vor einer verlässlichen Empfehlung bitte ergänzen:</p><ul>';
            plan.gaps.forEach(gap=>{html+='<li>'+esc(gap)+'</li>';});
            html+='</ul><small>Gebäude-/Forschungsseiten besuchen; fehlende Voraussetzungen über „Mindestliste lesen“ laden. Dein Ziel bleibt erhalten.</small>';
        }else if(!plan.steps.length)html+='<p style="color:#7CFF7C">Gewählte Zielstufe erreicht.</p>';
        else {
            html+='<p style="color:#7CFF7C"><strong>'+(plan.steps[0].running?'Läuft bereits: ':'Nächster Schritt: ')+esc(plan.steps[0].name+' → Stufe '+plan.steps[0].level)+'</strong></p><ol>';
            plan.steps.forEach(step=>{html+='<li>'+esc(step.name+' → Stufe '+step.level+(step.running?' · läuft':''))+'</li>';});
            html+='</ol>';
        }
        return html+'<small>Reihenfolge nach Voraussetzungen; keine Zusage des zeitlich schnellsten Wegs. Ressourcen, Energie und freie Bau-/Forschungsplätze vor dem Start im Spiel prüfen. Nach neu erfasstem Fortschritt wird die Liste angepasst.</small></section>';
    }
    // Ausbauschwellen und Forschungswirkung nach primezahls Angaben und Kurts Spielabgleich.

    // ===== [HASA-26] Flottenkapazität und Flottenstatistik =====
    const HASA_FLOTTENSTUFEN = [
        { id: 'SPACESTATION', name: 'Raumstation', type: 'building', max: 22, schwellen: [[2, 1], [7, 2], [12, 4], [17, 8]] },
        { id: 'SPACEPORT', name: 'Raumhafen', type: 'building', max: 18, schwellen: [[1, 1], [8, 2], [13, 4]] },
        { id: 'NAVIGATIONTECH', name: 'Navigationstechnik', type: 'research', max: 31 },
        { id: 'COMPUTERTECH', name: 'Computertechnik', type: 'research', max: 31 },
        { id: 'COMMUNICATIONTECH', name: 'Kommunikationstechnik', type: 'research', max: 31 }
    ];
    const HASA_FLOTTENZAHL = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
    const HASA_FLOTTEN_IST_ZAHL = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const HASA_FLOTTENSTATUS_NACHRICHT = 'hasa-flottenstatus-v1';

    function parseHasaFlottenwert(wert) {
        return /^\d{1,6}(?:[.,]\d{1,2})?$/.test(wert) ? Number(wert.replace(',', '.')) : null;
    }

    function leseHasaFlottenstatus(doc) {
        for (const tabelle of doc.querySelectorAll('table')) {
            const zeilen = Array.from(tabelle.rows);
            const kopf = zeilen.findIndex(zeile => /^Gebäudeklasse\s*\/\s*Stufe$/i.test(text(zeile.cells[0])));
            if (kopf < 0) continue;
            const flotte = Array.from(zeilen[kopf].cells).findIndex(zelle => /^Flotten$/i.test(text(zelle)));
            if (flotte < 1) continue;
            const gebaeude = { SPACESTATION: 0, SPACEPORT: 0 };
            const gesehen = new Set();
            for (const zeile of zeilen.slice(kopf + 1)) {
                const titel = text(zeile.cells[0]);
                if (!titel) continue;
                const anzahl = parseHasaFlottenwert(text(zeile.cells[flotte]));
                if (/^Summe$/i.test(titel)) {
                    if (anzahl !== null) return { anzahl, gebaeude };
                    break;
                }
                const eintrag = titel.match(/^([A-Z][A-Z0-9_-]*)\s+(\d{1,3})$/i);
                if (!eintrag || anzahl === null) break;
                const id = eintrag[1].toUpperCase();
                if (!Object.hasOwn(gebaeude, id)) continue;
                if (gesehen.has(id)) break;
                gesehen.add(id);
                gebaeude[id] = Number(eintrag[2]);
            }
        }
        return null;
    }

    function hasaFlottenPlanetKennung(doc) {
        const auswahl = doc.querySelector('select.PlanetSelectBox');
        const id = auswahl && String(auswahl.value || '').trim();
        if (id) return 'id:' + id;
        const name = hasaFlottenPlanetname(doc);
        return name ? 'name:' + name : '';
    }

    function hasaFlottenPlanetname(doc) {
        return text(doc.querySelector('.ResPlanetName') || doc.querySelector('select.PlanetSelectBox')?.selectedOptions?.[0]);
    }

    function installiereHasaFlottenstatistik() {
        const opener = window.opener;
        let spielseite, planet, planetname;
        try {
            if (opener?.location.pathname !== HASA_CONFIG.SPIEL_PFAD) return;
            spielseite = opener.document;
            planet = hasaFlottenPlanetKennung(spielseite);
            planetname = hasaFlottenPlanetname(spielseite);
        } catch (_) { return; }
        if (!planet) return;
        let zuletzt = '';
        const timer = setInterval(function () {
            // Ein stehen gebliebenes Statistikfenster darf keine Werte nach einem Planetenwechsel übernehmen.
            try {
                if (opener.closed || opener.document !== spielseite || hasaFlottenPlanetKennung(spielseite) !== planet) {
                    clearInterval(timer);
                    return;
                }
                const docs = hasaAddressDocuments();
                const planetImStatus = docs.map(hasaFlottenPlanetKennung).filter(Boolean);
                if (planetImStatus.some(kennung => kennung.startsWith(planet.split(':', 1)[0] + ':') && kennung !== planet)) return;
                if (planetname && docs.map(hasaFlottenPlanetname).some(name => name && name !== planetname)) return;
                let beobachtung = null;
                for (const doc of docs) {
                    beobachtung = leseHasaFlottenstatus(doc);
                    if (beobachtung) break;
                }
                if (!beobachtung) {
                    zuletzt = '';
                    return;
                }
                const fingerabdruck = JSON.stringify(beobachtung);
                if (fingerabdruck === zuletzt) return;
                zuletzt = fingerabdruck;
                opener.postMessage({ typ: HASA_FLOTTENSTATUS_NACHRICHT, planet, ...beobachtung }, window.location.origin);
            } catch (_) { clearInterval(timer); }
        }, 750);
    }

    function leseHasaFlottenIstwert(planetKey) {
        if (!planetKey) return null;
        try { return JSON.parse(sessionStorage.getItem('hasa_flottenstatus_' + planetKey)); }
        catch (_) { return null; }
    }

    function speichereHasaFlottenIstwert(planetKey, anzahl, gebaeude = null) {
        if (!planetKey || !Number.isFinite(anzahl) || anzahl < 0 || anzahl > 999999) return false;
        const stand = leseFlottenkapazitaetsstufen();
        for (const objekt of HASA_FLOTTENSTUFEN) {
            if (!gebaeude || objekt.type !== 'building') continue;
            const stufe = gebaeude[objekt.id];
            if (!Number.isInteger(stufe) || stufe < 0 || stufe > objekt.max) return false;
            stand[objekt.id] = stufe;
        }
        try {
            sessionStorage.setItem('hasa_flottenstatus_' + planetKey, JSON.stringify({
                anzahl, gebaeude, stand, um: Date.now()
            }));
        } catch (_) { return false; }
        return true;
    }

    function empfangeHasaFlottenstatistik(ereignis) {
        const daten = ereignis.data;
        if (ereignis.origin !== window.location.origin || daten?.typ !== HASA_FLOTTENSTATUS_NACHRICHT
            || !istHasaFuerSitzungAktiv() || !daten.planet || daten.planet !== hasaFlottenPlanetKennung(document)) return;
        try {
            if (ereignis.source?.opener !== window || !ereignis.source.location.pathname.startsWith(HASA_CONFIG.STATISTIK_PFAD)
                || !daten.gebaeude || !speichereHasaFlottenIstwert(techTreeGebaeudeSpeicherKey(), daten.anzahl, daten.gebaeude)) return;
        } catch (_) { return; }
        // Nur die Karte neu lesen, damit Auswahl, Scrollposition und Planerliste stehen bleiben.
        const karte = document.getElementById('haa-flottenkapazitaet');
        if (karte) {
            const offen = karte.querySelector('details').open;
            const vorschau = Array.from(karte.querySelectorAll('input')).filter(feld => feld.value !== feld.defaultValue)
                .map(feld => [feld.id, feld.value]);
            const fokus = karte.contains(document.activeElement) ? document.activeElement.id : '';
            karte.outerHTML = baueFlottenkapazitaetHtml();
            document.querySelector('#haa-flottenkapazitaet details').open = offen;
            for (const [id, wert] of vorschau) document.getElementById(id).value = wert;
            verbindeFlottenkapazitaet();
            if (fokus) document.getElementById(fokus)?.focus({ preventScroll: true });
        }
    }

    function berechneFlottenkapazitaet(stufen) {
        let basis = 0;
        let wirksameForschung = 0;
        for (const objekt of HASA_FLOTTENSTUFEN) {
            const stufe = stufen[objekt.id];
            if (!Number.isInteger(stufe) || stufe < 0 || stufe > objekt.max) return null;
            if (objekt.schwellen) {
                let beitrag = 0;
                for (const [schwelle, wert] of objekt.schwellen) {
                    if (stufe >= schwelle) beitrag = wert;
                }
                basis += beitrag;
            } else {
                wirksameForschung += Math.max(0, stufe - 1);
            }
        }
        // In Fünfzehnteln rechnen und erst bei der Anzeige auf zwei Stellen runden.
        return { basis, wirksameForschung, fuenfzehntel: basis * (15 + wirksameForschung) };
    }

    function naechsteWirksameFlottenstufe(objekt, stufe) {
        if (stufe === null) return null;
        if (objekt.schwellen) return objekt.schwellen.find(([schwelle]) => schwelle > stufe)?.[0] ?? null;
        return stufe < objekt.max ? Math.max(2, stufe + 1) : null;
    }

    function leseFlottenkapazitaetsstufen() {
        const forschung = laden(techTreeAktuellerStandKey(), {}) || {};
        const forschungGelesen = Object.values(forschung).some(eintrag => eintrag?.type === 'research')
            || HASA_FLOTTENSTUFEN.some(objekt => objekt.type === 'research' && forschung['id:' + objekt.id]);
        return Object.fromEntries(HASA_FLOTTENSTUFEN.map(function (objekt) {
            if (objekt.type === 'research' && !forschungGelesen) return [objekt.id, null];
            const aktuell = ermittleErfuellungsstand({ ...objekt, level: 1 }).aktuell;
            return [objekt.id, aktuell ?? (objekt.type === 'research' ? 0 : null)];
        }));
    }

    function baueFlottenkapazitaetHtml() {
        const stufen = leseFlottenkapazitaetsstufen();
        const planetKey = techTreeGebaeudeSpeicherKey();
        const planet = planetKey
            ? text(document.querySelector('.ResPlanetName')) || findeAktuellenPlanetennamen() : '';
        const ist = leseHasaFlottenIstwert(planetKey);
        if (ist?.gebaeude) {
            for (const objekt of HASA_FLOTTENSTUFEN.filter(eintrag => eintrag.type === 'building')) {
                const gelesen = ermittleErfuellungsstand({ ...objekt, level: 1 });
                if (stufen[objekt.id] === null || (gelesen.seenAt ?? 0) <= ist.um) stufen[objekt.id] = ist.gebaeude[objekt.id];
            }
        }
        const istPasst = ist && HASA_FLOTTENSTUFEN.every(({ id }) =>
            ist.stand[id] === null || stufen[id] === null || ist.stand[id] === stufen[id]);
        const felder = HASA_FLOTTENSTUFEN.map(function (objekt) {
            const id = 'haa-flottenstufe-' + objekt.id;
            return '<tr><th scope="row"><label for="' + id + '">' + objekt.name + '</label></th>'
                + '<td><input id="' + id + '" type="number" min="0" max="' + objekt.max + '" step="1" value="'
                + esc(stufen[objekt.id] ?? '') + '" placeholder="–" style="width:4em;"></td>'
                + '<td data-naechste-flottenstufe="' + objekt.id + '" style="color:#c6d9df;"></td></tr>';
        }).join('');
        return '<section id="haa-flottenkapazitaet" aria-labelledby="haa-flottenkapazitaet-titel" style="margin:3px 0 9px;border:1px solid #40646b;border-radius:6px;background:#1a2930;">'
            + '<div style="padding:8px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">'
            + '<div><strong id="haa-flottenkapazitaet-titel" style="color:#d7f0f3;">Flottenkapazität</strong>'
            + '<div style="font-size:11px;color:#c6d9df;">' + esc(planet || 'Aktueller Planet nicht erkannt') + '</div></div>'
            + '<div role="status" style="text-align:right;"><strong data-flottenkapazitaet-wert data-ist="' + (istPasst ? esc(ist.anzahl) : '') + '" data-ist-quelle="' + (istPasst && ist.gebaeude ? 'Gebäudestatus' : 'Spielwert eingetragen') + '" style="font-size:20px;color:#a6eaf0;">–</strong>'
            + ' <span style="font-size:11px;color:#c6d9df;">Flotten</span><div data-flottenkapazitaet-status style="font-size:11px;color:#c6d9df;"></div></div></div>'
            + '<details style="border-top:1px solid #40646b;"><summary style="padding:5px 10px;cursor:pointer;color:#d7f0f3;">Stufen &amp; Ausbau vergleichen</summary>'
            + '<div style="padding:0 10px 8px;overflow-x:auto;">'
            + '<p style="font-size:11px;color:#c6d9df;margin:0 0 5px;">Die Ausbauformel ist im Spiel noch nicht vollständig verifiziert.</p>'
            + '<table style="width:100%;border-spacing:4px;text-align:left;">'
            + '<thead style="color:#c6d9df;"><tr><th scope="col">Gebäude / Forschung</th><th scope="col">Stufe</th><th scope="col">Zuwachs laut Formel</th></tr></thead><tbody>'
            + felder + '</tbody></table><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;">'
            + '<button type="button" data-flottenkapazitaet-reset>Ist-Stand übernehmen</button>'
            + '<button type="button" data-flottenkapazitaet-maximum>Vollausbau im Modell (84 Flotten)</button>'
            + (planetKey ? '<button type="button" data-flottenkapazitaet-ist>Spielwert eintragen</button>' : '') + '</div>'
            + '<p data-flottenkapazitaet-abgleich hidden style="font-size:11px;color:#c6d9df;margin:7px 0 0;"></p>'
            + '<p style="font-size:11px;color:#c6d9df;margin:7px 0 0;">Raumstation und Raumhafen ergeben den Basiswert. Ab Stufe 2 bringt jede Forschungsstufe zusätzlich 1/15 des Basiswerts.</p>'
            + '</div></details></section>';
    }

    function verbindeFlottenkapazitaet() {
        const karte = document.getElementById('haa-flottenkapazitaet');
        if (!karte) return;
        const zeilen = HASA_FLOTTENSTUFEN.map(objekt => ({
            objekt,
            feld: karte.querySelector('#haa-flottenstufe-' + objekt.id),
            naechste: karte.querySelector('[data-naechste-flottenstufe="' + objekt.id + '"]')
        }));
        const wert = karte.querySelector('[data-flottenkapazitaet-wert]');
        const status = karte.querySelector('[data-flottenkapazitaet-status]');
        const abgleich = karte.querySelector('[data-flottenkapazitaet-abgleich]');
        function aktualisieren() {
            const stufen = Object.fromEntries(zeilen.map(({ objekt, feld }) => [
                objekt.id, feld.value === '' || !feld.validity.valid ? null : feld.valueAsNumber
            ]));
            const planstufen = { ...stufen };
            const luecken = HASA_FLOTTENSTUFEN.filter(({ type, id }) => type === 'building' && stufen[id] === null);
            const hatGebaeude = luecken.length < 2;
            for (const { id } of luecken) planstufen[id] = 0;
            const ungueltig = zeilen.some(({ feld }) => !feld.validity.valid);
            const ergebnis = hatGebaeude && !ungueltig ? berechneFlottenkapazitaet(planstufen) : null;
            const vorschau = zeilen.some(({ feld }) => feld.value !== feld.defaultValue);
            const spielwert = !vorschau && wert.dataset.ist !== '' ? Number(wert.dataset.ist) : null;
            wert.textContent = spielwert !== null ? HASA_FLOTTEN_IST_ZAHL.format(spielwert)
                : ergebnis ? (luecken.length ? '≥ ' : '') + HASA_FLOTTENZAHL.format(ergebnis.fuenfzehntel / 15) : '–';
            status.textContent = spielwert !== null ? 'Ist-Wert · ' + wert.dataset.istQuelle
                : ergebnis ? (vorschau ? 'Vorschau nach Formel' : 'Formelwert') + (luecken.length ? ' · ' + luecken[0].name + ' fehlt im Datenstand' : ' · Basis ' + ergebnis.basis)
                    : ungueltig ? 'Stufenbereich prüfen' : 'Gebäudestatus → Flotte öffnen oder Stufen eintragen';
            const formelwert = ergebnis ? HASA_FLOTTEN_IST_ZAHL.format(ergebnis.fuenfzehntel / 15) : '';
            abgleich.hidden = spielwert === null || luecken.length > 0 || !ergebnis || formelwert === wert.textContent;
            abgleich.textContent = abgleich.hidden ? '' : 'Bei diesen Stufen ergibt die Ausbauformel ' + formelwert + '. Oben steht der Spielwert.';
            for (const { objekt, naechste } of zeilen) {
                const stufe = stufen[objekt.id];
                const ziel = naechsteWirksameFlottenstufe(objekt, stufe);
                if (ziel === null) {
                    naechste.textContent = stufe === null ? '–' : 'Kein weiterer Zuwachs';
                    continue;
                }
                const nachAusbau = ergebnis && berechneFlottenkapazitaet({ ...planstufen, [objekt.id]: ziel });
                const diff = nachAusbau ? nachAusbau.fuenfzehntel - ergebnis.fuenfzehntel : null;
                naechste.textContent = diff === 0 ? 'Gebäudebasis fehlt'
                    : 'Stufe ' + ziel + (diff === null ? '' : ' · +' + HASA_FLOTTENZAHL.format(diff / 15));
            }
        }
        karte.addEventListener('input', aktualisieren);
        karte.querySelector('[data-flottenkapazitaet-reset]').onclick = function () {
            for (const { feld } of zeilen) feld.value = feld.defaultValue;
            aktualisieren();
        };
        karte.querySelector('[data-flottenkapazitaet-maximum]').onclick = function () {
            for (const { objekt, feld } of zeilen) {
                feld.value = objekt.schwellen?.[objekt.schwellen.length - 1][0] ?? objekt.max;
            }
            aktualisieren();
        };
        const spielwertKnopf = karte.querySelector('[data-flottenkapazitaet-ist]');
        if (spielwertKnopf) spielwertKnopf.onclick = function () {
            const eingabe = window.prompt('Summe aus Gebäudestatus → Flotte', wert.dataset.ist.replace('.', ','));
            if (eingabe === null) return;
            const anzahl = parseHasaFlottenwert(eingabe.trim());
            if (anzahl === null || !speichereHasaFlottenIstwert(techTreeGebaeudeSpeicherKey(), anzahl)) {
                window.alert('Bitte einen gültigen Flottenwert eingeben, zum Beispiel 2,60.');
                return;
            }
            wert.dataset.ist = String(anzahl);
            wert.dataset.istQuelle = 'Spielwert eingetragen';
            for (const { feld } of zeilen) feld.value = feld.defaultValue;
            aktualisieren();
        };
        aktualisieren();
    }


    // ===== [HASA-27] Planungsanzeige, Hauptbox und UI-Bedienung =====
    function baueTechTreeTestHtml() {
        const previous = HAA_PLAN_LESEKONTEXT;
        HAA_PLAN_LESEKONTEXT = { reads: new Map(), planetErmittelt: false, planetKey: null };
        try { return baueTechTreeTestHtmlAusStand(); }
        finally { HAA_PLAN_LESEKONTEXT = previous; }
    }
    function baueTechTreeTestHtmlAusStand() {
        const graph = laden(STORAGE_TECHTREE_GRAPH, {});
        const auswahl = ladeStanAuswahl();
        const zielId = auswahl && auswahl.id;
        const zielStufe = Number(auswahl && auswahl.level) || 1;
        const objekt = zielId && graph ? graph[zielId] : null;
        const status = laden(STORAGE_TECHTREE_STATUS, null);
        const erledigteZeigen = laden(STORAGE_TECHTREE_ERLEDIGT_ZEIGEN, '0') === '1';
        const alle = objekt ? sammleTechTreeAnforderungen(graph, zielId, zielStufe) : [];
        const bewertet = alle.map(function (req) { return Object.assign({}, req, ermittleErfuellungsstand(req)); });
        const offen = bewertet.filter(function (req) { return req.aktuell !== null && !req.erledigt; });
        const unbekannt = bewertet.filter(function (req) { return req.aktuell === null; });
        const erledigt = bewertet.filter(function (req) { return req.erledigt; });
        const sichtbar = erledigteZeigen ? bewertet : bewertet.filter(function(req) { return !req.erledigt; });
        let html = baueFlottenkapazitaetHtml() + baueStanNavigationHtml();
        if (!zielId) return html + '<div style="margin-top:8px;color:#aaa;">Nach dem STAN-Import ein Ziel auswählen.</div>';
        html += '<div style="margin-top:9px;border-top:1px solid #555;padding-top:7px;">';
        html += '<div style="font-size:12px;margin-bottom:5px;">Zielstufe: <input id="haa-techtree-zielstufe" type="number" min="1" max="999" value="' + esc(zielStufe) + '" style="width:65px;"> · Gebäude: aktueller Planet · Forschung: planetenübergreifend</div>';
        html += '<div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;"><button id="haa-techtree-import" style="font-size:11px;">Mindestliste lesen</button></div>';
        if (status && status.state !== 'ok') html += '<div style="margin-top:4px;color:' + (status.state === 'error' ? '#FF8080' : '#FFD27C') + ';font-size:12px;">' + esc(status.message || '') + '</div>';
        if (objekt) {
            html += '<label style="display:block;margin-top:5px;font-size:11px;color:#bbb;"><input id="haa-techtree-erledigt" type="checkbox" ' + (erledigteZeigen ? 'checked' : '') + '> vollständige Ansicht (erledigte zeigen)</label>';
            html += '<div style="font-size:12px;margin-top:3px;"><span style="color:#FFD27C;">offen: <b>' + offen.length + '</b></span> · <span style="color:#7CFF7C;">erledigt: <b>' + erledigt.length + '</b></span> · <span style="color:#facc15;">noch nicht erfasst: <b>' + unbekannt.length + '</b></span></div>';
            html += baueTechTreeZielwegHtml(graph, auswahl);
            ['building','research','ship','defense','unknown'].forEach(function (typ) {
                const gruppe = sichtbar.filter(function (req) { return (req.type || 'unknown') === typ; });
                if (!gruppe.length) return;
                html += '<div style="margin-top:7px;color:#FFD27C;font-weight:bold;">' + techTreeTypSymbol(typ) + ' ' + esc(techTreeTypLabel(typ)) + '</div>';
                gruppe.sort(function (a,b) { return String(a.name).localeCompare(String(b.name),'de'); }).forEach(function (req) {
                    html += '<div style="display:grid;grid-template-columns:18px minmax(180px,1fr) auto;gap:4px;padding:2px 0;color:' + (req.erledigt ? '#888' : '#fff') + ';"><span>' + (req.erledigt ? '✓' : '➜') + '</span><button type="button" class="haa-req-ziel" data-id="' + esc(req.id) + '" data-name="' + esc(req.name) + '" data-type="' + esc(req.type || 'unknown') + '" data-level="' + esc(req.level) + '" title="' + esc(["Als Zwischenziel übernehmen", kolonisationsTooltip(req), hqPlanungsTooltip(req)].filter(Boolean).join("\n")) + '" style="text-align:left;background:transparent;border:0;padding:0;color:inherit;cursor:pointer;text-decoration:underline;text-decoration-style:dotted;">' + esc(req.name) + ' <small style="display:block;color:#aaa;">' + esc((req.direkt ? 'Direkt' : 'Sekundär') + ' · für ' + (req.fuer || []).join(', ')) + '</small> <span style="color:#777;font-size:10px;">[' + esc(req.id) + ']</span></button><b style="text-align:right;white-space:nowrap;">benötigt ' + esc(req.level) + (req.aktuell !== null ? '<br><span style="font-weight:normal;color:#aaa;">vorhanden ' + esc(req.aktuell) + (req.running ? ' · Stufe ' + esc(req.targetLevel) + ' läuft' : '') + '</span>' : '<br><span style="font-weight:normal;color:#facc15;">noch nicht erfasst</span>') + '</b></div>';
                });
            });
        }
        const debugDaten = laden(STORAGE_TECHTREE_DEBUG, null);
        if (TECHTREE_DIAGNOSE_ANZEIGEN && debugDaten && Array.isArray(debugDaten.lines)) {
            html += '<details style="margin-top:10px;border:1px solid #704f2a;border-radius:4px;background:#130f0b;">';
            html += '<summary style="cursor:pointer;padding:6px;color:#FFD27C;font-weight:bold;">Diagnose</summary>';
            html += '<div style="padding:6px;">';
            html += '<div style="display:flex;gap:6px;margin-bottom:5px;"><button id="haa-techtree-debug-kopieren" style="font-size:11px;">Debug kopieren</button><button id="haa-techtree-debug-loeschen" style="font-size:11px;">Debug löschen</button></div>';
            html += '<pre id="haa-techtree-debug-text" style="white-space:pre-wrap;overflow:auto;max-height:420px;margin:0;padding:6px;background:#090807;color:#ddd;border:1px solid #444;font-size:10px;line-height:1.35;">' + esc(debugDaten.lines.join('\n')) + '</pre>';
            html += '</div></details>';
        }
        return html + '</div>';
    }

    function verbindeTechTreeTestButtons() {
        verbindeFlottenkapazitaet();
        const neuEinlesen = document.getElementById('haa-stand-neueinlesen');
        if (neuEinlesen) neuEinlesen.onclick = techTreeSpielstandNeuEinlesen;
        const stanBtn = document.getElementById('haa-stan-import');
        const stanDatei = document.getElementById('haa-stan-datei');
        if (stanBtn && stanDatei) stanBtn.onclick = function () { stanDatei.value = ''; stanDatei.click(); };
        if (stanDatei) stanDatei.onchange = function () {
            const datei = stanDatei.files && stanDatei.files[0];
            if (datei) importiereStanDatei(datei).catch(function () {});
        };
        const auswahlUmschalten = document.getElementById('haa-stan-auswahl-umschalten');
        if (auswahlUmschalten) auswahlUmschalten.onclick = function () {
            const offen = laden(STORAGE_STAN_AUSWAHL_OFFEN, '0') === '1';
            speichern(STORAGE_STAN_AUSWAHL_OFFEN, offen ? '0' : '1');
            baueBox();
        };
        Array.from(document.querySelectorAll('.haa-stan-ziel')).forEach(function (btn) {
            btn.onclick = function () {
                const stand = ermittleErfuellungsstand({ id: btn.dataset.id, name: btn.dataset.name, type: btn.dataset.type, level: 1 });
                const auswahl = { id: btn.dataset.id, name: btn.dataset.name, type: btn.dataset.type, level: (stand.aktuell === null ? 1 : stand.aktuell + 1), selectedAt: Date.now() };
                speichern(STORAGE_STAN_AUSWAHL, auswahl);
                speichern(STORAGE_STAN_NAVIGATION, { category: auswahl.type, targetId: auswahl.id, at: Date.now() });
                speichern(STORAGE_STAN_AUSWAHL_OFFEN, '0');
                baueBox();
            };
        });
        const stufe = document.getElementById('haa-techtree-zielstufe');
        if (stufe) stufe.onchange = function () {
            const a = ladeStanAuswahl();
            if (!a) return;
            a.level = Math.max(1, Math.min(999, Number(stufe.value) || 1));
            speichern(STORAGE_STAN_AUSWAHL, a);
            importiereTechTreeZiel(a.id, a.level, true).catch(function () {});
        };
        const btn = document.getElementById('haa-techtree-import');
        if (btn) btn.onclick = function () {
            const auswahl = ladeStanAuswahl();
            if (!auswahl) return;
            btn.disabled = true;
            importiereTechTreeZiel(auswahl.id, auswahl.level || 1, true).catch(function () {});
        };
        const erledigt = document.getElementById('haa-techtree-erledigt');
        if (erledigt) erledigt.onchange = function () { speichern(STORAGE_TECHTREE_ERLEDIGT_ZEIGEN, erledigt.checked ? '1' : '0'); baueBox(); };

        Array.from(document.querySelectorAll('.haa-req-ziel')).forEach(function (zielBtn) {
            zielBtn.onclick = function () {
                const id = String(zielBtn.dataset.id || '').trim().toUpperCase();
                const name = String(zielBtn.dataset.name || id).trim();
                const type = String(zielBtn.dataset.type || 'unknown');
                const level = Math.max(1, Number(zielBtn.dataset.level) || 1);
                if (!id) return;
                const neu = { id: id, name: name, type: type, level: level, selectedAt: Date.now(), quelle: 'anforderungsliste' };
                speichern(STORAGE_STAN_AUSWAHL, neu);
                speichern(STORAGE_STAN_NAVIGATION, { category: type, targetId: id, at: Date.now() });
                speichern(STORAGE_STAN_AUSWAHL_OFFEN, '0');
                HAA_UI_AKTIVER_BEREICH = 'techtree';
                speichern(STORAGE_UI_AKTIVER_BEREICH, 'techtree');
                const scrollStaende=laden(STORAGE_UI_SCROLL,{})||{};
                scrollStaende.techtree=0;
                speichern(STORAGE_UI_SCROLL,scrollStaende);
                importiereTechTreeZiel(id, level, true).catch(function () {});
                baueBox();
            };
        });

        const debugKopieren = document.getElementById('haa-techtree-debug-kopieren');
        if (debugKopieren) debugKopieren.onclick = function () {
            const el = document.getElementById('haa-techtree-debug-text');
            const inhalt = el ? el.textContent : '';
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(inhalt).then(function () {
                    debugKopieren.textContent = 'kopiert';
                    setTimeout(function () { debugKopieren.textContent = 'Debug kopieren'; }, 1200);
                }).catch(function () {});
            }
        };
        const debugLoeschen = document.getElementById('haa-techtree-debug-loeschen');
        if (debugLoeschen) debugLoeschen.onclick = function () {
            speichern(STORAGE_TECHTREE_DEBUG, null);
            baueBox();
        };
    }


    function baueAccordionBereichHtml(id, titel, inhaltHtml) {
        const offen = HAA_UI_AKTIVER_BEREICH === id;
        let html = '';
        html += '<details class="haa-accordion" data-haa-bereich="' + esc(id) + '" ' + (offen ? 'open' : '') + ' ';
        html += 'style="margin-top:6px;border:1px solid #555;border-radius:4px;background:#191612;min-height:0;">';
        html += '<summary style="padding:7px 8px;cursor:pointer;color:#FFD27C;font-weight:bold;';
        html += 'list-style-position:inside;user-select:none;">' + titel + (id === 'techtree' ? ' <button id="haa-techtree-extern" type="button" style="float:right;cursor:pointer;" title="TechTree in eigenem Fenster öffnen">TechTree ↗</button>' : '') + '</summary>';
        html += '<div class="haa-bereich-inhalt" data-haa-scroll-bereich="' + esc(id) + '" ';
        html += 'style="padding:0 8px 8px 8px;min-height:0;overflow-y:auto;overflow-x:auto;">' + inhaltHtml + '</div>';
        html += '</details>';
        return html;
    }

    function aktualisiereAccordionLayout() {
        Array.from(document.querySelectorAll('#haa-box details.haa-accordion')).forEach(function (details) {
            details.style.display = details.open ? 'flex' : 'block';
            details.style.flexDirection = details.open ? 'column' : '';
            details.style.flex = '0 0 auto';
            if(!details.open)details.style.height='';
            details.style.overflow = details.open ? 'hidden' : '';
            const inhalt = details.querySelector('.haa-bereich-inhalt');
            if (inhalt) inhalt.style.flex = details.open ? '1 1 auto' : '';
        });
        aktualisiereInnenhoehe();
    }

    function aktualisiereInnenhoehe(boxVorgabe) {
        const box = boxVorgabe || document.getElementById('haa-box');
        if (!box || HAA_UI_BOX_ZU) return;

        const details = box.querySelector('details.haa-accordion[open]');
        if (!details) return;
        const inhalt = details.querySelector('.haa-bereich-inhalt');
        if (!inhalt) return;

        // Nicht die ganze Resthöhe beanspruchen: geschlossene Bereiche darunter
        // und der Inhaltswrapper von <details> müssen im Fenster bleiben.
        const summary=details.querySelector('summary');
        const summaryBottom=summary.getBoundingClientRect().bottom;
        let reserve=12;
        for(let next=details.nextElementSibling;next;next=next.nextElementSibling){
            if(next.classList.contains('haa-resize-griff'))continue;
            const style=getComputedStyle(next);
            if(style.display!=='none')reserve+=next.getBoundingClientRect().height
                +(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0);
        }
        const available=Math.max(0,Math.floor(Math.min(box.getBoundingClientRect().bottom,window.innerHeight)-summaryBottom-reserve));
        details.style.flex='0 0 auto';
        details.style.height=(summaryBottom-details.getBoundingClientRect().top+available)+'px';
        const rahmen=inhalt.closest('.haa-scroll-rahmen');
        const target=rahmen||inhalt;
        target.style.height=available+'px';
        target.style.maxHeight=available+'px';
        target.style.flex='0 0 auto';
        inhalt.style.height=available+'px';
        inhalt.style.maxHeight=available+'px';
        inhalt.style.overflowY='auto';
        inhalt.style.boxSizing='border-box';
        inhalt.dispatchEvent(new Event('hasa-layout'));
    }

    function installierePlanScrollHinweise(inhalt) {
        if (!inhalt || inhalt.dataset.hasaScrollHinweise === '1') return;
        inhalt.dataset.hasaScrollHinweise = '1';
        inhalt.style.flex = '1 1 auto';
        inhalt.style.minWidth = '0';

        const rahmen = document.createElement('div');
        rahmen.className = 'haa-scroll-rahmen';
        rahmen.style.cssText = 'display:flex;flex:1 1 auto;min-height:0;min-width:0;overflow:hidden;';
        inhalt.parentNode.insertBefore(rahmen, inhalt);
        rahmen.appendChild(inhalt);

        const host = document.createElement('div');
        host.className = 'haa-scroll-hinweise';
        host.style.cssText = 'position:relative;flex:0 0 38px;margin-left:4px;z-index:50;pointer-events:none;';
        host.innerHTML = ''
            + '<button data-r="up" title="Nach oben scrollen">⬆</button>'
            + '<button data-r="down" title="Nach unten scrollen">⬇</button>'
            + '<button data-r="left" title="Nach links scrollen">⬅</button>'
            + '<button data-r="right" title="Nach rechts scrollen">➡</button>';
        rahmen.appendChild(host);

        const buttons = {};
        Array.from(host.querySelectorAll('button')).forEach(function (b) {
            buttons[b.dataset.r] = b;
            b.style.cssText = 'pointer-events:auto;display:none;position:absolute;right:0;width:34px;padding:2px 4px;border:2px solid #ff3030;border-radius:4px;background:#650000;color:#fff;font-weight:bold;font-size:18px;line-height:1;cursor:pointer;box-shadow:0 0 5px #000;';
        });
        buttons.up.style.top = '0';
        buttons.down.style.bottom = '0';
        buttons.left.style.top = 'calc(50% - 36px)';
        buttons.right.style.top = 'calc(50% + 4px)';

        function update() {
            const eps = 3;
            const oben = inhalt.scrollTop > eps;
            const unten = inhalt.scrollTop + inhalt.clientHeight < inhalt.scrollHeight - eps;
            const links = inhalt.scrollLeft > eps;
            const rechts = inhalt.scrollLeft + inhalt.clientWidth < inhalt.scrollWidth - eps;
            buttons.up.style.display = oben ? 'inline-block' : 'none';
            buttons.down.style.display = unten ? 'inline-block' : 'none';
            buttons.left.style.display = links ? 'inline-block' : 'none';
            buttons.right.style.display = rechts ? 'inline-block' : 'none';
        }

        buttons.up.onclick = function () { inhalt.scrollBy({ top: -Math.max(120, inhalt.clientHeight * 0.6), behavior: 'smooth' }); };
        buttons.down.onclick = function () { inhalt.scrollBy({ top: Math.max(120, inhalt.clientHeight * 0.6), behavior: 'smooth' }); };
        buttons.left.onclick = function () { inhalt.scrollBy({ left: -Math.max(160, inhalt.clientWidth * 0.6), behavior: 'smooth' }); };
        buttons.right.onclick = function () { inhalt.scrollBy({ left: Math.max(160, inhalt.clientWidth * 0.6), behavior: 'smooth' }); };
        inhalt.addEventListener('scroll', update, { passive: true });
        inhalt.addEventListener('hasa-layout', update);
        window.addEventListener('resize', update, { passive: true });
        setTimeout(update, 0);
        setTimeout(update, 250);
    }

    function oeffneExternenTechTree(event) {
        event.preventDefault();
        event.stopPropagation();
        const breite = Math.round(window.screen.availWidth * 0.65);
        const hoehe = Math.round(window.screen.availHeight * 0.65);
        const links = Math.round((window.screen.availLeft || 0) + (window.screen.availWidth - breite) / 2);
        const oben = Math.round((window.screen.availTop || 0) + (window.screen.availHeight - hoehe) / 2);
        const fenster = window.open(HASA_TECHTREE_HOME_URL, 'HASA_TechTree',
            'popup=yes,resizable=yes,scrollbars=yes,width=' + breite + ',height=' + hoehe + ',left=' + links + ',top=' + oben);
        if (fenster) { fenster.opener = null; fenster.focus(); }
        else { window.alert('Bitte Pop-ups für Horizon erlauben und anschließend noch einmal auf TechTree klicken.'); }
    }

    function aktualisiereForschungsmodul() {
        const modul = document.querySelector('#haa-box details[data-haa-bereich="techtree"]');
        if (!modul) return;
        const inhalt = modul.querySelector('.haa-bereich-inhalt');
        if (!inhalt) return;

        if (!modul.open) {
            if (inhalt.firstChild) inhalt.replaceChildren();
            return;
        }
        if (inhalt.firstChild) return;

        inhalt.innerHTML = baueTechTreeTestHtml();
        verbindeTechTreeTestButtons();
        aktivierePlanlistenKlappung();
        aktivierePlanStatusSticky();
        aktualisiereAccordionLayout();
        const scroll = Number((laden(STORAGE_UI_SCROLL, {}) || {}).techtree);
        if (Number.isFinite(scroll) && scroll > 0) inhalt.scrollTop = scroll;
    }

    function verbindeHasaUiButtons(neuAufbauen) {
        const techTreeButton = document.getElementById('haa-techtree-extern');
        if (techTreeButton) techTreeButton.onclick = oeffneExternenTechTree;

        const ausButton = document.getElementById('haa-hauptschalter-aus');
        if (ausButton) ausButton.onclick = deaktiviereHasaFuerSitzung;

        const klappButton = document.getElementById('haa-box-klappen');
        if (klappButton) {
            klappButton.onclick = function () {
                HAA_UI_BOX_ZU = !HAA_UI_BOX_ZU;
                speichern(STORAGE_UI_BOX_ZU, HAA_UI_BOX_ZU ? '1' : '0');
                neuAufbauen();
            };
        }

        Array.from(document.querySelectorAll('#haa-box details.haa-accordion')).forEach(function (details) {
            details.addEventListener('toggle', function () {
                // Beim Neuaufbau können noch Toggle-Ereignisse alter Elemente
                // ausstehen. Sie dürfen den aktuellen Menüstand nicht verändern.
                if (!details.isConnected) return;
                const bereich = details.dataset.haaBereich || '';

                if (!details.open) {
                    if (HAA_UI_AKTIVER_BEREICH === bereich) {
                        HAA_UI_AKTIVER_BEREICH = '';
                        speichern(STORAGE_UI_AKTIVER_BEREICH, '');
                    }
                    aktualisiereForschungsmodul();
                    aktualisiereAccordionLayout();
                    setTimeout(aktualisiereInnenhoehe, 0);
                    return;
                }

                HAA_UI_AKTIVER_BEREICH = bereich;
                speichern(STORAGE_UI_AKTIVER_BEREICH, bereich);
                Array.from(document.querySelectorAll('#haa-box details.haa-accordion')).forEach(function (anderes) {
                    if (anderes !== details) anderes.open = false;
                });
                aktualisiereForschungsmodul();
                aktualisiereAccordionLayout();
                setTimeout(aktualisiereInnenhoehe, 0);
            });
        });

        aktualisiereForschungsmodul();
        aktualisiereAccordionLayout();

        const scrollStaende = laden(STORAGE_UI_SCROLL, {});
        Array.from(document.querySelectorAll('#haa-box .haa-bereich-inhalt')).forEach(function (inhalt) {
            const bereich = inhalt.dataset.haaScrollBereich || '';
            const gespeichert = scrollStaende && Number(scrollStaende[bereich]);
            // Erst den endgültigen Scrollcontainer samt Pfeilrahmen und Höhe
            // herstellen. Das spätere Umhängen setzt sonst scrollTop wieder auf 0.
            installierePlanScrollHinweise(inhalt);
            aktualisiereInnenhoehe();
            if (Number.isFinite(gespeichert) && gespeichert > 0) {
                inhalt.scrollTop = gespeichert;
            }
            inhalt.addEventListener('scroll', function () {
                if (!inhalt.isConnected || !inhalt.closest('details')?.open) return;
                const aktuell = laden(STORAGE_UI_SCROLL, {});
                const neu = aktuell && typeof aktuell === 'object' && !Array.isArray(aktuell) ? aktuell : {};
                neu[bereich] = Math.round(inhalt.scrollTop);
                speichern(STORAGE_UI_SCROLL, neu);
            }, { passive: true });
        });
        setTimeout(aktualisiereInnenhoehe, 0);
        setTimeout(aktualisiereInnenhoehe, 200);
    }

    function baueBox() {
        speichereTechTreeSpielstandAusSeite();
        const datenLive = leseAscensions();
        const ap = leseAP();
        const apNaechsterReset = leseAPBeimNaechstenReset();
        const ascensionSichtbar = datenLive.length > 0;
        const ascStatusAktuell = ascensionSichtbar ? erstelleAscensionStatus(datenLive, ap, apNaechsterReset) : null;

        if (ascStatusAktuell) speichereAscensionStatus(ascStatusAktuell);

        const ascStatus = ascStatusAktuell || ladeAscensionStatus();
        const datenAnzeige = ascensionSichtbar
            ? datenLive
            : (ascStatus && Array.isArray(ascStatus.skills) ? ascStatus.skills : []);
        const favoriten = ladeFavoriten(datenAnzeige);
        const spalten = ladeSpalten();
        const ziel = aktualisiereUeberwachungsStatus();
        const forschung = aktualisiereForschungsStatus();

        const box = grundBox();
        let html = '';
        html += '<div title="Letzter Statusscan: ' + esc(HAA_LETZTE_SCAN_DAUER_MS) + ' ms" ';
        html += 'style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:bold;font-size:16px;">';
        const scanStatus = laden(STORAGE_SEITENSCAN_STATUS, { state: 'green', message: 'bereit' });
        html += '<span>⭐ HASA ' + esc(HASA_VERSION) + ' ' + baueHasaKopfStatuspunktHtml(scanStatus) + '</span>';
        html += '<div style="display:flex;gap:5px;">';
        html += '<button id="haa-hauptschalter-aus" type="button" title="HASA für diese Spielsitzung ausschalten" ';
        html += 'style="height:26px;font-weight:bold;cursor:pointer;">HASA aus</button>';
        html += '<button id="haa-box-klappen" type="button" title="HASA ' + (HAA_UI_BOX_ZU ? 'öffnen' : 'einklappen') + '" ';
        html += 'style="min-width:30px;height:26px;font-weight:bold;cursor:pointer;">' + (HAA_UI_BOX_ZU ? '▾' : '▴') + '</button>';
        html += '</div>';
        html += '</div>';

        if (!HAA_UI_BOX_ZU) {
            html += baueHasaStatusHtml();
            let ascensionHtml = baueAscensionDashboardHtml(ascStatus);

            if (datenAnzeige.length) {
                ascensionHtml += '<table style="border-collapse:collapse;width:100%;color:white;margin-top:3px;">';
                ascensionHtml += '<tr><td></td>';
                if (spalten.stufe) ascensionHtml += '<td title="Aktuelle Stufe" style="text-align:right;color:#FFD27C;">Stufe</td>';
                if (spalten.letzte) ascensionHtml += '<td title="Kosten der zuletzt gekauften Stufe" style="text-align:right;color:#FFD27C;">Letzte</td>';
                if (spalten.kosten) ascensionHtml += '<td title="Kosten der nächsten Stufe" style="text-align:right;color:#FFD27C;">Nächste</td>';
                if (spalten.invest) ascensionHtml += '<td title="Insgesamt investierte Ascension-Punkte" style="text-align:right;color:#FFD27C;">Investiert</td>';
                ascensionHtml += '</tr>';

                datenAnzeige.filter(function (e) {
                    return favoriten.includes(e.name);
                }).forEach(function (e) {
                    const apFrei = ascStatus ? ascStatus.apFrei : null;
                    const kaufbar = apFrei !== null && e.kosten !== null && apFrei >= e.kosten;
                    const farbe = kaufbar ? '#7CFF7C' : '#FF8080';

                    ascensionHtml += '<tr style="color:' + farbe + ';">';
                    ascensionHtml += '<td style="padding-right:8px;">' + (kaufbar ? '✅ ' : '❌ ') + esc(e.name) + '</td>';
                    if (spalten.stufe) ascensionHtml += '<td style="text-align:right;padding-left:8px;">' + esc(e.stufe ?? '-') + '</td>';
                    if (spalten.letzte) ascensionHtml += '<td style="text-align:right;padding-left:8px;">' + esc(e.letzte ?? '-') + '</td>';
                    if (spalten.kosten) ascensionHtml += '<td style="text-align:right;padding-left:8px;">' + esc(e.kostenText || 'N/A') + '</td>';
                    if (spalten.invest) ascensionHtml += '<td style="text-align:right;padding-left:8px;">' + esc(e.invest ?? '-') + '</td>';
                    ascensionHtml += '</tr>';
                });

                ascensionHtml += '</table>';
                ascensionHtml += '<div style="margin-top:8px;display:flex;gap:4px;">';
                ascensionHtml += '<button id="haa-auswahl" title="Angezeigte Ascension-Favoriten auswählen" style="flex:1;">Favoriten wählen</button>';
                ascensionHtml += '<button id="haa-spalten" title="Sichtbare Tabellenspalten auswählen und erklären" style="flex:1;">Spalten wählen</button>';
                ascensionHtml += '</div>';
            }

            html += baueHasaWerkzeugleisteHtml();
            ascensionHtml += bauePlanungsstandResetHtml();
            if (hatAscensionPunkte(ascStatus) || istAscensionSeite() || hasaAscensionFreigeschaltet()) {
                html += baueAccordionBereichHtml('ascension', '⭐ Ascension', ascensionHtml);
            }
            let alarmHtml = '<div style="font-weight:bold;color:#FFD27C;margin:2px 0 5px;">🏗 Baualarm</div>';
            alarmHtml += baueBaualarmHtml(ziel);
            alarmHtml += '<div style="font-weight:bold;color:#FFD27C;margin:12px 0 5px;padding-top:8px;border-top:1px solid #555;">🔬 Forschungsalarm</div>';
            alarmHtml += baueForschungsalarmHtml(forschung);
            html += baueAccordionBereichHtml('alarme', '⏰ Alarme', alarmHtml);
            html += baueAccordionBereichHtml('techtree', '🧭 Forschungsplanung', '');
            html += baueAccordionBereichHtml('galascanner', '🌌 Galaxiescanner', baueGalascannerImportHtml());
            // Das lokale Meldungsarchiv bleibt erhalten; die normale Spielansicht nutzt Serverlisten und Häkchen.
        }

        box.innerHTML = html;
        const hauptAus = document.getElementById('haa-hauptschalter-aus');
        if (hauptAus) hauptAus.onclick = deaktiviereHasaFuerSitzung;
        const hauptKlappen = document.getElementById('haa-box-klappen');
        if (hauptKlappen) hauptKlappen.onclick = function () {
            HAA_UI_BOX_ZU = !HAA_UI_BOX_ZU;
            speichern(STORAGE_UI_BOX_ZU, HAA_UI_BOX_ZU ? '1' : '0');
            baueBox();
        };
        aktiviereHasaResize(box);
        positioniereBox(box);

        const auswahl = document.getElementById('haa-auswahl');
        if (auswahl) auswahl.onclick = function () { baueAuswahl(datenAnzeige, favoriten); };

        const spaltenBtn = document.getElementById('haa-spalten');
        if (spaltenBtn) spaltenBtn.onclick = baueSpalten;

        verbindeHasaUiButtons(baueBox);
        verbindeBaualarmButtons(ziel, baueBox);
        verbindeForschungsalarmButtons(forschung, baueBox);
        verbindeGalascannerButtons();
        verbindeHasaExdrZielliste();
        aktualisierePrdrSymboleInGalaxie();
        aktualisiereBauMarkierungen();
    }

    function baueAuswahl(daten, favoriten) {
        const box = grundBox();

        let html = '<div style="font-weight:bold;margin-bottom:6px;">Favoriten auswählen</div>';
        html += '<div style="column-count:3;column-gap:18px;max-height:520px;overflow-y:auto;padding-right:8px;">';

        let letzteKat = '';
        daten.forEach(e => {
            if (e.kategorie !== letzteKat) {
                letzteKat = e.kategorie;
                html += '<div style="break-inside:avoid;margin-top:6px;color:#FFD27C;"><b>' + esc(letzteKat) + '</b></div>';
            }

            html += '<label style="display:block;break-inside:avoid;margin:2px 0;">';
            html += '<input class="haa-check" type="checkbox" value="' + esc(e.name) + '" '
                + (favoriten.includes(e.name) ? 'checked' : '') + '> ';
            html += esc(e.name);
            html += '</label>';
        });

        html += '</div>';
        html += '<button id="haa-save" style="margin-top:8px;width:100%;">speichern</button>';
        html += '<button id="haa-back" style="margin-top:4px;width:100%;">zurück</button>';

        box.innerHTML = html;
        aktiviereHasaResize(box);
        positioniereBox(box);

        document.getElementById('haa-save').onclick = function () {
            const namen = Array.from(document.querySelectorAll('.haa-check:checked')).map(e => e.value);
            speichern(STORAGE_FAVORITEN, namen);
            baueBox();
        };

        document.getElementById('haa-back').onclick = baueBox;
    }

    function baueSpalten() {
        const box = grundBox();
        const spalten = ladeSpalten();

        box.innerHTML =
            '<div style="font-weight:bold;margin-bottom:6px;">Spalten auswählen</div>' +
            checkbox('stufe', 'Stufe = aktuelle Stufe', spalten.stufe) +
            checkbox('letzte', 'Letzte = Kosten der zuletzt gekauften Stufe', spalten.letzte) +
            checkbox('kosten', 'Nächste = Kosten der nächsten Stufe', spalten.kosten) +
            checkbox('invest', 'Investiert = insgesamt investierte Ascension-Punkte', spalten.invest) +
            '<button id="haa-save-spalten" style="margin-top:8px;width:100%;">speichern</button>' +
            '<button id="haa-back" style="margin-top:4px;width:100%;">zurück</button>';
        aktiviereHasaResize(box);
        positioniereBox(box);

        document.getElementById('haa-save-spalten').onclick = function () {
            const neu = {};
            ['stufe', 'letzte', 'kosten', 'invest'].forEach(k => {
                neu[k] = document.getElementById('haa-col-' + k).checked;
            });
            speichern(STORAGE_SPALTEN, neu);
            baueBox();
        };

        document.getElementById('haa-back').onclick = baueBox;
    }

    function checkbox(key, label, checked) {
        return '<label style="display:block;margin:4px 0;">' +
            '<input id="haa-col-' + key + '" type="checkbox" ' + (checked ? 'checked' : '') + '> ' +
            esc(label) +
            '</label>';
    }



    // ===== [HASA-28] Laufzeitstatus und Bauüberwachung =====
    let HAA_BAUALARM_TIMER = null;
    let HAA_BAUALARM_ANZEIGE_TIMER = null;
    let HAA_FORSCHUNGSALARM_TIMER = null;
    let HAA_FORSCHUNGSANZEIGE_TIMER = null;
    let HAA_AUDIO_CTX = null;
    let HAA_AUDIO_FREIGEGEBEN = false;
    let HAA_START_GELAUFEN = false;
    const HAA_SESSION_AKTIV_KEY = 'hasa_session_aktiv_alpha6';
    let HAA_PLANLISTEN_TIMER = null;
    let HAA_PLANSTATUS_TIMER = null;
    let HAA_DRAG_AKTIV = false;
    let HAA_DRAG_START_X = 0;
    let HAA_DRAG_START_Y = 0;
    let HAA_DRAG_BOX_X = 0;
    let HAA_DRAG_BOX_Y = 0;
    let HAA_DRAG_BOX = null;
    let HAA_RESIZE_AKTIV = false;
    let HAA_RESIZE_BOX = null;
    let HAA_RESIZE_RICHTUNG = '';
    let HAA_RESIZE_START_X = 0;
    let HAA_RESIZE_START_Y = 0;
    let HAA_RESIZE_START_RECT = null;
    let HAA_VORALARM_AUSGELOEST_LAUF = '';
    let HAA_UEBERWACHUNG_LETZTE_SYNC = 0;
    let HAA_AUDIO_KEEPALIVE_TIMER = null;
    let HAA_ALARM_BANNER_TIMER = null;
    let HAA_SYNC_LAEUFT = false;
    let HAA_LETZTE_SCAN_DAUER_MS = 0;
    let HAA_AUDIO_KEEPALIVE_OSC = null;
    let HAA_AUDIO_KEEPALIVE_GAIN = null;
    let HAA_AUDIO_NACHHOLEN = 0;
    let HAA_UI_BOX_ZU = laden(STORAGE_UI_BOX_ZU, '0') === '1';
    let HAA_UI_AKTIVER_BEREICH = laden(STORAGE_UI_AKTIVER_BEREICH, '') || '';

    /*
     * HASA 0.8 Beobachter-Engine
     *
     * Grundregel:
     *   HASA besitzt keine eigene Bauzeit mehr.
     *   Horizon ist die Uhr.
     *
     * Der Timer ist nur ein Taktgeber:
     *   - sichtbare Horizon-Zeit lesen
     *   - Text anzeigen
     *   - Sekundenwert nur fuer Voralarm pruefen
     *
     * Kein Date.now()-Countdown, keine Zielzeit als Wahrheit.
     */

    const HAA_CC_NAMEN = [
        'Koloniezentrum',
        'Großes Koloniezentrum',
        'Grosses Koloniezentrum',
        'Colonycenter',
        'Colony Center',
        'Kolonialverwaltung',
        'Provisorische Kolonialverwaltung'
    ];

    function istBaualarmAn() {
        return laden(STORAGE_BAUALARM, '0') === '1';
    }

    function setBaualarmAn(an) {
        speichern(STORAGE_BAUALARM, an ? '1' : '0');
        if (!an && HAA_BAUALARM_TIMER) {
            clearInterval(HAA_BAUALARM_TIMER);
            HAA_BAUALARM_TIMER = null;
        }
    }

    function istCcGebaeude(name) {
        const n = String(name || '').toLowerCase();
        return HAA_CC_NAMEN.some(cc => n.includes(cc.toLowerCase()));
    }

    function normalisiereGebaeudename(name) {
        const n = String(name || '')
            .replace(/^[\s○◉●◌◎⊙]+/, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!n || /^countdown$/i.test(n) || /^bauauftrag$/i.test(n)) {
            return 'Bauauftrag';
        }
        return n;
    }

    function zeitStringZuSekunden(zeit) {
        const m = String(zeit || '').match(/(\d+):(\d{2}):(\d{2}):(\d{2})s?/);
        if (!m) {
            return null;
        }

        const tage = Number(m[1]);
        const stunden = Number(m[2]);
        const minuten = Number(m[3]);
        const sekunden = Number(m[4]);

        return (((tage * 24) + stunden) * 60 + minuten) * 60 + sekunden;
    }

    function kuerzeZeitText(zeit) {
        const m = String(zeit || '').match(/(\d+):(\d{2}):(\d{2}):(\d{2})s?/);
        if (!m) {
            return String(zeit || '').replace(/s$/, '');
        }

        const tage = Number(m[1]);
        const stunden = Number(m[2]);
        const minuten = Number(m[3]);
        const sekunden = Number(m[4]);

        if (tage > 0) {
            return tage + ':' + String(stunden).padStart(2, '0') + ':' + String(minuten).padStart(2, '0') + ':' + String(sekunden).padStart(2, '0');
        }
        if (stunden > 0) {
            return stunden + ':' + String(minuten).padStart(2, '0') + ':' + String(sekunden).padStart(2, '0');
        }
        return minuten + ':' + String(sekunden).padStart(2, '0');
    }

    function merkeLetztenBauStatus(info) {
        if (!info || info.sekunden === null || info.sekunden === undefined) {
            return;
        }

        speichern(STORAGE_BAUSTATUS, {
            planet: info.planet || 'aktueller Planet',
            gebaeude: normalisiereGebaeudename(info.name || info.gebaeude),
            modus: info.modus || 'Bau',
            sekunden: Number(info.sekunden),
            zeitText: info.zeitText || formatSekunden(info.sekunden),
            zuletztGesehen: Date.now(),
            quelle: info.quelle || 'sichtbar'
        });
    }

    function ladeLetztenBauStatus() {
        const daten = laden(STORAGE_BAUSTATUS, null);
        if (!daten || daten.sekunden === null || daten.sekunden === undefined) {
            return null;
        }

        return {
            planet: daten.planet || 'aktueller Planet',
            name: normalisiereGebaeudename(daten.gebaeude),
            gebaeude: normalisiereGebaeudename(daten.gebaeude),
            modus: daten.modus || 'Bau',
            sekunden: Number(daten.sekunden),
            zeitText: daten.zeitText || formatSekunden(Number(daten.sekunden)),
            sichtbar: false,
            wartet: true,
            quelle: 'letzter-sichtbarer-wert'
        };
    }

    function baueBauInfo(name, zeit, quelle) {
        const sekunden = zeitStringZuSekunden(zeit);
        if (sekunden === null || sekunden < 0) {
            return null;
        }

        return {
            name: normalisiereGebaeudename(name),
            gebaeude: normalisiereGebaeudename(name),
            planet: 'aktueller Planet',
            modus: 'Bau',
            sekunden: sekunden,
            zeitText: kuerzeZeitText(zeit),
            sichtbar: true,
            wartet: false,
            quelle: quelle
        };
    }

    function findeBauInfoAusZeitZeilen(zeilen) {
        for (let i = 0; i < zeilen.length; i++) {
            const z = zeilen[i];
            const mZeit = z.match(/^Zeit:\s*(\d+:\d{2}:\d{2}:\d{2}s?)\s*$/i);
            if (!mZeit) {
                continue;
            }

            let name = 'Koloniezentrum';
            let rohName = '';

            for (let j = i - 1; j >= 0 && j >= i - 10; j--) {
                if (/wird gebaut/i.test(zeilen[j])) {
                    rohName = zeilen[j].replace(/\s*wird gebaut\..*$/i, '').trim();
                    name = rohName || name;
                    break;
                }
            }

            const kontext = (rohName + ' ' + zeilen.slice(Math.max(0, i - 10), i + 1).join(' ')).toLowerCase();
            if (istCcGebaeude(name) || /colonycenter|koloniezentrum|kolonialverwaltung/i.test(kontext)) {
                return baueBauInfo(name, mZeit[1], 'zeit-zeile');
            }
        }

        return null;
    }

    function findeBauInfoAusKategorieZeilen(bodyText) {
        const reKlammerBau = /\(([^()\n]+?)\s*:\s*(\d+:\d{2}:\d{2}:\d{2}s?)\s*\)/g;
        let match;
        let bester = null;

        while ((match = reKlammerBau.exec(bodyText)) !== null) {
            const name = match[1].trim();
            if (!istCcGebaeude(name) && !/colonycenter|koloniezentrum|kolonialverwaltung/i.test(name)) {
                continue;
            }

            const info = baueBauInfo(name, match[2], 'kategorie-zeile');
            if (info && (!bester || info.sekunden < bester.sekunden)) {
                bester = info;
            }
        }

        return bester;
    }

    function findeSichtbarenBauStatus() {
        const bodyText = document.body ? document.body.innerText : '';
        if (!bodyText) {
            return null;
        }

        const zeilen = bodyText.split(/\n+/).map(z => z.replace(/\s+/g, ' ').trim()).filter(Boolean);
        return findeBauInfoAusZeitZeilen(zeilen) || findeBauInfoAusKategorieZeilen(bodyText);
    }

    function aktualisiereBauStatusAusSeite() {
        const live = findeSichtbarenBauStatus();
        if (live) {
            merkeLetztenBauStatus(live);
            return live;
        }
        return ladeLetztenBauStatus();
    }

    function berechneGespeicherteRestsekunden(daten) {
        if (!daten) {
            return null;
        }

        const basisSekunden = Number(
            daten.restBasisSekunden !== undefined
                ? daten.restBasisSekunden
                : daten.sekunden
        );
        const basisZeit = Number(
            daten.restBasisZeit !== undefined
                ? daten.restBasisZeit
                : daten.zuletztGesehen
        );

        if (!Number.isFinite(basisSekunden)) {
            return null;
        }

        if (!Number.isFinite(basisZeit) || daten.status !== 'laeuft') {
            return Math.max(0, basisSekunden);
        }

        const vergangen = Math.max(0, Math.floor((Date.now() - basisZeit) / 1000));
        return Math.max(0, basisSekunden - vergangen);
    }

    function istForschungsauftrag(info) {
        const forschung = /^(forschung|research)$/i;
        return forschung.test(info?.typ || '') || forschung.test(info?.bereich || '');
    }

    function ladeBauUeberwachung() {
        const daten = laden(STORAGE_BAUUEBERWACHUNG, null);
        if (!daten || typeof daten !== 'object' || Array.isArray(daten) || istForschungsauftrag(daten)) {
            return null;
        }

        const name = normalisiereGebaeudename(daten.name || daten.gebaeude || '');
        if (!name || name === 'Bauauftrag') {
            return null;
        }

        const sekunden = berechneGespeicherteRestsekunden(daten);

        const aktuellerPlanet = findeAktuellenPlanetennamen();
        const gespeicherterPlanet = String(daten.planet || '').trim();
        const planetNichtErkannt = !gespeicherterPlanet
            || /^planet nicht erkannt$/i.test(gespeicherterPlanet)
            || /^aktueller planet$/i.test(gespeicherterPlanet);
        const reparierterPlanet = planetNichtErkannt && !/^planet nicht erkannt$/i.test(aktuellerPlanet)
            ? aktuellerPlanet
            : (gespeicherterPlanet || 'Planet nicht erkannt');

        if (reparierterPlanet !== gespeicherterPlanet) {
            daten.planet = reparierterPlanet;
            speichern(STORAGE_BAUUEBERWACHUNG, daten);
        }

        return {
            typ: daten.typ || 'ziel',
            bereich: daten.bereich || '',
            planet: reparierterPlanet,
            name: name,
            gebaeude: name,
            status: daten.status || (sekunden !== null ? 'laeuft' : 'vorgemerkt'),
            sekunden: sekunden,
            zeitText: sekunden !== null ? formatSekunden(sekunden) : '',
            sichtbar: false,
            wartet: false,
            quelle: daten.quelle || 'gespeicherte-ueberwachung',
            gestartetAm: daten.gestartetAm || null,
            ausgewaehltAm: daten.ausgewaehltAm || Date.now(),
            zuletztGesehen: daten.zuletztGesehen || Date.now(),
            restBasisSekunden: Number.isFinite(Number(daten.restBasisSekunden))
                ? Number(daten.restBasisSekunden)
                : sekunden,
            restBasisZeit: Number.isFinite(Number(daten.restBasisZeit))
                ? Number(daten.restBasisZeit)
                : Date.now(),
            letzteLiveSekunden: Number.isFinite(Number(daten.letzteLiveSekunden))
                ? Number(daten.letzteLiveSekunden)
                : null
        };
    }

    function speichereBauUeberwachung(info) {
        if (!info || istForschungsauftrag(info)) {
            return null;
        }

        const sekundenRoh = Number(info.sekunden);
        const sekunden = Number.isFinite(sekundenRoh) ? Math.max(0, sekundenRoh) : null;
        const status = info.status === 'laeuft' ? 'laeuft' : 'vorgemerkt';
        const jetzt = Date.now();

        const ziel = {
            typ: info.typ || 'ziel',
            bereich: info.bereich || ermittleAktuellenBereich(),
            planet: info.planet || findeAktuellenPlanetennamen() || 'Planet nicht erkannt',
            name: normalisiereGebaeudename(info.name || info.gebaeude || 'Bauauftrag'),
            gebaeude: normalisiereGebaeudename(info.name || info.gebaeude || 'Bauauftrag'),
            status: status,
            sekunden: sekunden,
            zeitText: sekunden !== null ? formatSekunden(sekunden) : '',
            quelle: info.quelle || 'benutzer-markierung',
            gestartetAm: status === 'laeuft' ? jetzt : null,
            ausgewaehltAm: jetzt,
            zuletztGesehen: jetzt,
            restBasisSekunden: status === 'laeuft' ? sekunden : null,
            restBasisZeit: status === 'laeuft' ? jetzt : null,
            letzteLiveSekunden: status === 'laeuft' ? sekunden : null
        };

        speichern(STORAGE_BAUUEBERWACHUNG, ziel);
        HAA_UEBERWACHUNG_LETZTE_SYNC = 0;
        setBaualarmAn(true);
        speichern(STORAGE_ALARM_AUSGELOEST, '');
        speichern(STORAGE_VORALARM_AUSGELOEST, '');
        HAA_VORALARM_AUSGELOEST_LAUF = '';
        return ziel;
    }

    function beendeBauUeberwachung() {
        speichern(STORAGE_BAUUEBERWACHUNG, null);
        HAA_UEBERWACHUNG_LETZTE_SYNC = 0;
        setBaualarmAn(false);
        speichern(STORAGE_ALARM_AUSGELOEST, '');
        speichern(STORAGE_VORALARM_AUSGELOEST, '');
        HAA_VORALARM_AUSGELOEST_LAUF = '';
        aktualisiereBauMarkierungen();
    }

    function bauInfoPasstZuUeberwachung(info, ziel) {
        if (!info || !ziel || istForschungsauftrag(info) || istForschungsauftrag(ziel)) {
            return false;
        }

        const a = normalisiereGebaeudename(info.name || info.gebaeude).toLowerCase();
        const b = normalisiereGebaeudename(ziel.name || ziel.gebaeude).toLowerCase();
        const planetA = String(info.planet || '').trim().toLowerCase();
        const planetB = String(ziel.planet || '').trim().toLowerCase();

        if (!a || !b || !(a === b || a.includes(b) || b.includes(a))) {
            return false;
        }

        if (planetA && planetB
                && planetA !== 'planet nicht erkannt'
                && planetB !== 'planet nicht erkannt'
                && planetA !== planetB) {
            return false;
        }

        const bereichA = String(info.bereich || '').toLowerCase();
        const bereichB = String(ziel.bereich || '').toLowerCase();
        if (bereichA && bereichB && bereichA !== bereichB) {
            return false;
        }

        return true;
    }

    function escapeRegExp(textWert) {
        return String(textWert || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function findeGlobalenZielZeitwert(ziel) {
        if (!ziel || !ziel.name) {
            return null;
        }

        const name = normalisiereGebaeudename(ziel.name);
        const nameRe = new RegExp(escapeRegExp(name), 'i');
        const zeitRe = /(\d+:\d{2}:\d{2}:\d{2}s?)/;

        const selektoren = [
            'tr',
            '.BldClsRow',
            '.BldClsBody',
            '[class*="event" i]',
            '[id*="event" i]',
            '[class*="order" i]',
            '[id*="order" i]'
        ];

        const elemente = Array.from(document.querySelectorAll(selektoren.join(',')))
            .slice(0, 1200);

        let bester = null;

        for (const el of elemente) {
            if (!el || el.closest('#haa-box') || el.closest('.haa-watch-circle')) {
                continue;
            }

            const t = text(el);
            if (!t || t.length > 350 || !nameRe.test(t)) {
                continue;
            }

            const m = t.match(zeitRe);
            if (!m) {
                continue;
            }

            const sekunden = zeitStringZuSekunden(m[1]);
            if (sekunden === null) {
                continue;
            }

            if (!bester || sekunden < bester.sekunden) {
                bester = {
                    sekunden: sekunden,
                    zeitText: kuerzeZeitText(m[1]),
                    element: el
                };
            }
        }

        return bester;
    }

    function holeUeberwachungsStatusMitSync(force) {
        const jetzt = Date.now();

        if (!force
                && HAA_UEBERWACHUNG_LETZTE_SYNC
                && jetzt - HAA_UEBERWACHUNG_LETZTE_SYNC < HASA_SYNC_INTERVALL_MS) {
            return ladeBauUeberwachung();
        }

        if (HAA_SYNC_LAEUFT) {
            return ladeBauUeberwachung();
        }

        HAA_SYNC_LAEUFT = true;
        const startZeit = performance.now();

        try {
            HAA_UEBERWACHUNG_LETZTE_SYNC = jetzt;
            return aktualisiereUeberwachungsStatus();
        } finally {
            HAA_LETZTE_SCAN_DAUER_MS = Math.round(performance.now() - startZeit);
            HAA_SYNC_LAEUFT = false;

            if (HAA_LETZTE_SCAN_DAUER_MS > 250) {
                console.warn(
                    'HASA Performance: Statusscan dauerte '
                    + HAA_LETZTE_SCAN_DAUER_MS
                    + ' ms.'
                );
            }
        }
    }

    function aktualisiereUeberwachungsStatus() {
        const ziel = ladeBauUeberwachung();
        if (!ziel) {
            return null;
        }

        const kandidaten = findeBauKandidaten();
        const live = kandidaten.find(function (k) {
            return bauInfoPasstZuUeberwachung(k.info, ziel);
        });

        if (live) {
            const info = live.info;

            if (ziel.status === 'laeuft' && info.status === 'baubar') {
                const fertig = Object.assign({}, ziel, {
                    status: 'fertig',
                    sekunden: 0,
                    zeitText: '0:00',
                    sichtbar: true,
                    wartet: false,
                    quelle: 'ziel-fertig-erkannt',
                    zuletztGesehen: Date.now()
                });

                loeseBaualarmAus(fertig);
                speichern(STORAGE_BAUUEBERWACHUNG, null);
                setBaualarmAn(false);
                speichern(STORAGE_VORALARM_AUSGELOEST, '');
                HAA_VORALARM_AUSGELOEST_LAUF = '';

                setTimeout(function () {
                    aktualisiereBauMarkierungen();
                    baueBox();
                }, 250);

                return null;
            }

            if (info.status === 'laeuft' && Number.isFinite(Number(info.sekunden))) {
                const liveSekunden = Math.max(0, Number(info.sekunden));
                const vorherLive = Number(ziel.letzteLiveSekunden);
                const jetzt = Date.now();

                // Horizon bleibt die Referenz, sobald dort ein kleinerer Wert erscheint.
                // Bleibt der DOM-Wert statisch, läuft HASA lokal sekündlich weiter.
                const mussNeuSynchronisieren =
                    ziel.status !== 'laeuft'
                    || !Number.isFinite(Number(ziel.restBasisSekunden))
                    || !Number.isFinite(Number(ziel.restBasisZeit))
                    || (Number.isFinite(vorherLive) && liveSekunden < vorherLive);

                const neu = Object.assign({}, ziel, info, {
                    name: normalisiereGebaeudename(info.name || ziel.name),
                    gebaeude: normalisiereGebaeudename(info.name || ziel.name),
                    planet: info.planet || ziel.planet,
                    bereich: info.bereich || ziel.bereich,
                    status: 'laeuft',
                    sichtbar: true,
                    wartet: false,
                    quelle: info.quelle || 'explorer',
                    gestartetAm: ziel.gestartetAm || jetzt,
                    zuletztGesehen: jetzt,
                    letzteLiveSekunden: liveSekunden
                });

                if (mussNeuSynchronisieren) {
                    neu.restBasisSekunden = liveSekunden;
                    neu.restBasisZeit = jetzt;
                    neu.sekunden = liveSekunden;
                } else {
                    neu.restBasisSekunden = ziel.restBasisSekunden;
                    neu.restBasisZeit = ziel.restBasisZeit;
                    neu.sekunden = berechneGespeicherteRestsekunden(neu);
                }

                neu.zeitText = formatSekunden(neu.sekunden);
                speichern(STORAGE_BAUUEBERWACHUNG, neu);
                return neu;
            }

            const neu = Object.assign({}, ziel, info, {
                name: normalisiereGebaeudename(info.name || ziel.name),
                gebaeude: normalisiereGebaeudename(info.name || ziel.name),
                planet: info.planet || ziel.planet,
                bereich: info.bereich || ziel.bereich,
                status: 'vorgemerkt',
                sekunden: null,
                zeitText: '',
                sichtbar: true,
                wartet: false,
                quelle: info.quelle || 'explorer',
                zuletztGesehen: Date.now(),
                restBasisSekunden: null,
                restBasisZeit: null,
                letzteLiveSekunden: null
            });
            speichern(STORAGE_BAUUEBERWACHUNG, neu);
            return neu;
        }

        const global = findeGlobalenZielZeitwert(ziel);
        if (global && ziel.status === 'laeuft') {
            const jetzt = Date.now();
            const globalSekunden = Math.max(0, Number(global.sekunden));

            const synchronisiert = Object.assign({}, ziel, {
                sekunden: globalSekunden,
                zeitText: formatSekunden(globalSekunden),
                sichtbar: true,
                wartet: false,
                quelle: 'globaler-statusscanner',
                zuletztGesehen: jetzt,
                restBasisSekunden: globalSekunden,
                restBasisZeit: jetzt,
                letzteLiveSekunden: globalSekunden
            });

            speichern(STORAGE_BAUUEBERWACHUNG, synchronisiert);
            return synchronisiert;
        }

        // Auch ohne sichtbare Quelle läuft ein bereits gestarteter Countdown lokal weiter.
        const lokalSekunden = berechneGespeicherteRestsekunden(ziel);
        return Object.assign({}, ziel, {
            sekunden: lokalSekunden,
            zeitText: Number.isFinite(Number(lokalSekunden))
                ? formatSekunden(lokalSekunden)
                : '',
            sichtbar: false,
            wartet: false,
            quelle: 'lokaler-fortlauf'
        });
    }


    // ===== [HASA-29] Alarmanzeige, akustische Alarme und Auslösung =====
    function formatSekunden(sec) {
        sec = Math.max(0, Math.floor(sec));
        const d = Math.floor(sec / 86400);
        const h = Math.floor((sec % 86400) / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        if (d > 0) return d + ':' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        return m + ':' + String(s).padStart(2, '0');
    }

    function zeigeBaualarmStatus(info) {
        const restEl = document.getElementById('haa-baualarm-rest');
        if (!restEl) {
            return;
        }

        if (!info) {
            restEl.textContent = 'unbekannt';
            return;
        }

        if (info.status !== 'laeuft' || !Number.isFinite(Number(info.sekunden))) {
            restEl.textContent = 'noch nicht gestartet';
        } else {
            restEl.textContent = info.zeitText || formatSekunden(info.sekunden);
        }
    }

    function starteBaualarmAnzeigeTicker(info) {
        if (HAA_BAUALARM_ANZEIGE_TIMER) {
            clearInterval(HAA_BAUALARM_ANZEIGE_TIMER);
            HAA_BAUALARM_ANZEIGE_TIMER = null;
        }

        function tick() {
            const restEl = document.getElementById('haa-baualarm-rest');
            if (!restEl) {
                clearInterval(HAA_BAUALARM_ANZEIGE_TIMER);
                HAA_BAUALARM_ANZEIGE_TIMER = null;
                return;
            }

            zeigeBaualarmStatus(holeUeberwachungsStatusMitSync(false));
        }

        zeigeBaualarmStatus(holeUeberwachungsStatusMitSync(true));
        HAA_BAUALARM_ANZEIGE_TIMER = setInterval(tick, 1000);
    }

    function holeAudioContext() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
            return null;
        }

        if (!HAA_AUDIO_CTX || HAA_AUDIO_CTX.state === 'closed') {
            HAA_AUDIO_CTX = new AudioCtx();
        }

        return HAA_AUDIO_CTX;
    }

    function istAudioAktiv() {
        return !!(
            HAA_AUDIO_CTX
            && HAA_AUDIO_CTX.state === 'running'
            && HAA_AUDIO_FREIGEGEBEN
        );
    }

    function starteAudioKeepalive() {
        const ctx = holeAudioContext();
        if (!ctx || ctx.state !== 'running' || HAA_AUDIO_KEEPALIVE_OSC) {
            return;
        }

        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.value = 18;
            gain.gain.value = 0.000001;

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();

            HAA_AUDIO_KEEPALIVE_OSC = osc;
            HAA_AUDIO_KEEPALIVE_GAIN = gain;
        } catch (e) {
            console.warn('HASA Audio-Keepalive fehlgeschlagen:', e);
        }
    }

    async function schalteAudioFrei() {
        const ctx = holeAudioContext();
        if (!ctx) {
            HAA_AUDIO_FREIGEGEBEN = false;
            return false;
        }

        try {
            if (ctx.state === 'suspended') {
                await ctx.resume();
            }

            if (ctx.state !== 'running') {
                HAA_AUDIO_FREIGEGEBEN = false;
                return false;
            }

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            gain.gain.value = 0.0001;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.03);

            HAA_AUDIO_FREIGEGEBEN = true;
            starteAudioKeepalive();
            return true;
        } catch (e) {
            HAA_AUDIO_FREIGEGEBEN = false;
            console.warn('HASA Audiofreigabe fehlgeschlagen:', e);
            return false;
        }
    }

    async function spieleNachgeholtenAlarm() {
        if (!HAA_AUDIO_NACHHOLEN || !istAudioAktiv()) {
            return;
        }

        const anzahl = HAA_AUDIO_NACHHOLEN;
        HAA_AUDIO_NACHHOLEN = 0;

        for (let i = 0; i < anzahl; i++) {
            setTimeout(function () {
                hasaBeep();
            }, i * 550);
        }
    }

    function installiereAudioFreigabe() {
        const handler = function () {
            if (!istHasaFuerSitzungAktiv()) return;
            schalteAudioFrei().then(function (ok) {
                if (ok) {
                    spieleNachgeholtenAlarm();
                }
            });
        };

        window.addEventListener('pointerdown', handler, { capture: true, passive: true });
        window.addEventListener('mousedown', handler, { capture: true, passive: true });
        window.addEventListener('contextmenu', handler, { capture: true, passive: true });
        window.addEventListener('keydown', handler, { capture: true, passive: true });
        window.addEventListener('touchstart', handler, { capture: true, passive: true });

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && HAA_AUDIO_CTX && HAA_AUDIO_CTX.state === 'suspended') {
                HAA_AUDIO_CTX.resume().then(function () {
                    HAA_AUDIO_FREIGEGEBEN = HAA_AUDIO_CTX.state === 'running';
                    if (HAA_AUDIO_FREIGEGEBEN) {
                        starteAudioKeepalive();
                        spieleNachgeholtenAlarm();
                    }
                }).catch(function () {});
            }
        });
    }

    async function hasaBeep() {
        try {
            const ctx = holeAudioContext();
            if (!ctx) {
                HAA_AUDIO_FREIGEGEBEN = false;
                return false;
            }

            if (ctx.state === 'suspended') {
                try {
                    await ctx.resume();
                } catch (e) {
                    HAA_AUDIO_FREIGEGEBEN = false;
                    return false;
                }
            }

            if (ctx.state !== 'running') {
                HAA_AUDIO_FREIGEGEBEN = false;
                return false;
            }

            function ton(start, freq, dauer, laut) {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'square';
                osc.frequency.value = freq;

                gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
                gain.gain.exponentialRampToValueAtTime(laut, ctx.currentTime + start + 0.02);
                gain.gain.setValueAtTime(laut, ctx.currentTime + start + Math.max(0.03, dauer - 0.05));
                gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dauer);

                osc.connect(gain);
                gain.connect(ctx.destination);

                osc.start(ctx.currentTime + start);
                osc.stop(ctx.currentTime + start + dauer + 0.02);
            }

            // HASA 1.0.3a: ein einzelner kurzer Alarmton.
            ton(0.00, 740, 0.28, 0.24);

            HAA_AUDIO_FREIGEGEBEN = true;
            starteAudioKeepalive();
            return true;
        } catch (e) {
            HAA_AUDIO_FREIGEGEBEN = false;
            console.warn('HASA Ton konnte nicht abgespielt werden:', e);
            return false;
        }
    }

    async function spieleAlarmfolge(anzahl) {
        const ok = await hasaBeep();
        if (!ok) {
            HAA_AUDIO_NACHHOLEN = Math.max(HAA_AUDIO_NACHHOLEN, 1);
            return false;
        }
        return true;
    }

    function zeigeHasaAlarmBanner(textWert, kritisch) {
        const alt = document.getElementById('haa-alarm-banner');
        if (alt) {
            alt.remove();
        }

        if (HAA_ALARM_BANNER_TIMER) {
            clearTimeout(HAA_ALARM_BANNER_TIMER);
            HAA_ALARM_BANNER_TIMER = null;
        }

        const banner = document.createElement('div');
        banner.id = 'haa-alarm-banner';
        banner.textContent = textWert;
        banner.title = 'Zum Schließen anklicken';
        banner.style.position = 'fixed';
        banner.style.zIndex = '1000001';
        banner.style.left = '50%';
        banner.style.top = '18px';
        banner.style.transform = 'translateX(-50%)';
        banner.style.maxWidth = '760px';
        banner.style.padding = '12px 18px';
        banner.style.border = kritisch ? '3px solid #ff5a5a' : '2px solid #FFD27C';
        banner.style.borderRadius = '6px';
        banner.style.background = kritisch ? '#4a1515' : '#211d18';
        banner.style.color = '#fff';
        banner.style.fontFamily = 'Arial, sans-serif';
        banner.style.fontSize = '16px';
        banner.style.fontWeight = 'bold';
        banner.style.boxShadow = '0 0 16px #000';
        banner.style.cursor = 'pointer';

        banner.onclick = function () {
            banner.remove();
            if (HAA_ALARM_BANNER_TIMER) {
                clearTimeout(HAA_ALARM_BANNER_TIMER);
                HAA_ALARM_BANNER_TIMER = null;
            }
        };

        document.body.appendChild(banner);

        HAA_ALARM_BANNER_TIMER = setTimeout(function () {
            if (banner && banner.parentNode) {
                banner.remove();
            }
            HAA_ALARM_BANNER_TIMER = null;
        }, kritisch ? 30000 : 15000);
    }

    function alarmKey(info) {
        if (!info) {
            return '';
        }
        return [
            normalisiereGebaeudename(info.name || 'ziel'),
            info.planet || '',
            info.bereich || '',
            String(info.gestartetAm || info.ausgewaehltAm || '')
        ].join('|');
    }

    function voralarmKey(info, vorlaufSekunden) {
        if (!info) {
            return '';
        }
        return [info.name || 'bau', String(vorlaufSekunden || 0)].join('|');
    }

    function loeseVoralarmAus(info, vorlaufSekunden) {
        const key = voralarmKey(info, vorlaufSekunden);
        if (!key) {
            return;
        }
        if (HAA_VORALARM_AUSGELOEST_LAUF === key
                || laden(STORAGE_VORALARM_AUSGELOEST, '') === key) {
            return;
        }

        HAA_VORALARM_AUSGELOEST_LAUF = key;
        speichern(STORAGE_VORALARM_AUSGELOEST, key);

        const istForschung = info && info.typ === 'forschung';
        spieleAlarmfolge(1);
        document.title = istForschung
            ? '🔬 HASA Forschungsvoralarm - Horizon'
            : '🔔 HASA Voralarm - Horizon';
        zeigeHasaAlarmBanner(
            (istForschung ? 'HASA Forschungsvoralarm: ' : 'HASA Voralarm: ')
                + (info && info.name ? info.name : (istForschung ? 'Forschung' : 'Ziel'))
                + ' ist bald fertig.',
            false
        );
    }

    function loeseBaualarmAus(info) {
        const key = alarmKey(info);
        if (key && laden(STORAGE_ALARM_AUSGELOEST, '') === key) {
            return;
        }
        if (key) {
            speichern(STORAGE_ALARM_AUSGELOEST, key);
        }

        const istForschung = info && info.typ === 'forschung';
        spieleAlarmfolge(1);
        document.title = istForschung
            ? '🔬 Forschung fertig - Horizon'
            : '🔔 Ziel fertig - Horizon';

        zeigeHasaAlarmBanner(
            (istForschung ? 'HASA Forschungsalarm: ' : 'HASA Alarm: ')
                + (info && info.name ? info.name : (istForschung ? 'Forschung' : 'Ziel'))
                + ' ist fertig.',
            true
        );
    }

    function starteBaualarmWennNoetig(info) {
        if (HAA_BAUALARM_TIMER) {
            clearInterval(HAA_BAUALARM_TIMER);
            HAA_BAUALARM_TIMER = null;
        }

        if (!istBaualarmAn() || !ladeBauUeberwachung()) {
            return;
        }

        HAA_BAUALARM_TIMER = setInterval(function () {
            if (!istBaualarmAn() || !ladeBauUeberwachung()) {
                clearInterval(HAA_BAUALARM_TIMER);
                HAA_BAUALARM_TIMER = null;
                return;
            }

            const aktuell = holeUeberwachungsStatusMitSync(false);
            if (!aktuell || aktuell.status !== 'laeuft' || !Number.isFinite(Number(aktuell.sekunden))) {
                return;
            }

            const vorlauf = ladeVorlaufSekunden();
            if (vorlauf > 0
                    && aktuell.sekunden > HASA_ALARM_VORLAUF_SEKUNDEN
                    && aktuell.sekunden <= vorlauf) {
                loeseVoralarmAus(aktuell, vorlauf);
            }

            if (vorlauf > 0 && aktuell.sekunden > vorlauf + 10) {
                HAA_VORALARM_AUSGELOEST_LAUF = '';
                speichern(STORAGE_VORALARM_AUSGELOEST, '');
            }

            if (aktuell.sekunden <= HASA_ALARM_VORLAUF_SEKUNDEN) {
                clearInterval(HAA_BAUALARM_TIMER);
                HAA_BAUALARM_TIMER = null;
                loeseBaualarmAus(aktuell);
                beendeBauUeberwachung();
                setTimeout(baueBox, 500);
            }
        }, 1000);
    }

    function baueBaualarmHtml(ziel) {
        const vorlauf = ladeVorlaufSekunden();
        let html = '';

        const istForschung = ziel && String(ziel.typ || '').toLowerCase() === 'forschung';

        html += '<div style="margin-top:2px;">';

        if (ziel) {
            html += '<div style="margin-top:6px;padding:7px;border:1px solid #3f3a32;border-radius:4px;">';
            html += '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">';
            html += '<div>';
            html += '<div style="font-weight:bold;font-size:14px;">'
                + esc(normalisiereGebaeudename(ziel.name)) + '</div>';
            if (!istForschung) {
                html += '<div style="font-size:11px;color:#aaa;margin-top:2px;">'
                    + esc(ziel.planet || 'Planet nicht erkannt') + '</div>';
            }

            if (ziel.status === 'laeuft' && Number.isFinite(Number(ziel.sekunden))) {
                html += '<div id="haa-baualarm-rest" style="margin-top:3px;color:#7CFF7C;font-weight:bold;">'
                    + esc(formatSekunden(ziel.sekunden)) + '</div>';
            } else {
                html += '<div id="haa-baualarm-rest" style="margin-top:3px;color:#FFD27C;font-weight:bold;">wartet</div>';
            }

            html += '</div>';
            html += '<button id="haa-ziel-kreis" type="button" title="Überwachung beenden" ';
            html += 'style="width:22px;height:22px;border-radius:50%;border:2px solid #FFD27C;';
            html += 'background:#211d18;color:#FFD27C;cursor:pointer;">◉</button>';
            html += '</div>';
            html += '</div>';
        } else {
            html += '<div style="margin-top:5px;color:#aaa;font-size:12px;">Kein Ziel ausgewählt.</div>';
        }

        html += '<div style="margin-top:7px;display:grid;grid-template-columns:76px 1fr;gap:4px;align-items:center;">';
        html += '<label for="haa-vorlauf-select" style="color:#ccc;">Vorlauf:</label>';
        html += '<select id="haa-vorlauf-select" style="width:100%;">';
        html += baueVorlaufOption(0, 'aus', vorlauf);
        html += baueVorlaufOption(30, '30 Sekunden', vorlauf);
        html += baueVorlaufOption(60, '1 Minute', vorlauf);
        html += baueVorlaufOption(120, '2 Minuten', vorlauf);
        html += baueVorlaufOption(300, '5 Minuten', vorlauf);
        html += '</select>';
        html += '</div>';

        html += '<div style="margin-top:6px;display:flex;gap:4px;">';
        html += '<button id="haa-alarm-toggle" style="flex:1;">'
            + (ziel
                ? 'Überwachung beenden'
                : (istAudioAktiv() ? 'Ton aktiv' : 'Ton freigeben'))
            + '</button>';
        html += '<button id="haa-ton-test" style="flex:1;">Ton testen</button>';
        html += '</div>';
        html += '</div>';
        return html;
    }

    function verbindeBaualarmButtons(bau, neuAufbauen) {
        starteBaualarmAnzeigeTicker(bau);
        starteBaualarmWennNoetig(bau);

        const alarmBtn = document.getElementById('haa-alarm-toggle');
        if (alarmBtn) {
            alarmBtn.onclick = async function () {
                const zielAktuell = ladeBauUeberwachung();

                if (zielAktuell) {
                    beendeBauUeberwachung();
                    neuAufbauen();
                    return;
                }

                await schalteAudioFrei();
                neuAufbauen();
            };
        }

        const zielKreis = document.getElementById('haa-ziel-kreis');
        if (zielKreis) {
            zielKreis.onclick = async function () {
                const frei = await schalteAudioFrei();
                if (frei) starteAudioKeepalive();
                if (ladeBauUeberwachung()) beendeBauUeberwachung();
                neuAufbauen();
            };
        }

        const tonBtn = document.getElementById('haa-ton-test');
        if (tonBtn) {
            tonBtn.onclick = async function () {
                await schalteAudioFrei();
                await hasaBeep();
                neuAufbauen();
            };
        }

        verbindeZielUndVorlaufButtons(neuAufbauen);
    }



    // ===== [HASA-30] Spielbereich, Planet, Gebäudestatus und Markierungen =====
    function entferneBauMarkierungen() {
        document.querySelectorAll('.haa-watch-circle').forEach(function (el) {
            el.remove();
        });
    }

    function ermittleAktuellenBereich() {
        const aktiv = document.querySelector('.NavLinkActive');
        if (aktiv && aktiv.id) {
            return aktiv.id.replace(/^nav_/, '').toLowerCase();
        }

        const m = String(location.search || '').match(/[?&]cmd=([^&]+)/i);
        return m ? decodeURIComponent(m[1]).toLowerCase() : 'unbekannt';
    }

    function findeAktuellenPlanetennamen() {
        const selected = document.querySelector('select.PlanetSelectBox option:checked');
        if (selected) {
            const name = text(selected);
            if (name) return name;
        }

        const select = document.querySelector('select.PlanetSelectBox');
        if (select && select.options && select.selectedIndex >= 0) {
            const option = select.options[select.selectedIndex];
            const name = text(option);
            if (name) return name;
        }

        const direkteSelektoren = [
            '#PlanetName', '#planetName', '#planetname',
            '.PlanetName', '.planetName', '.planetname',
            '#PlanetSelectBox', '.PlanetSelectBox',
            '[data-planet-name]'
        ];
        for (let i = 0; i < direkteSelektoren.length; i += 1) {
            const elemente = Array.from(document.querySelectorAll(direkteSelektoren[i]));
            for (let j = 0; j < elemente.length; j += 1) {
                const el = elemente[j];
                if (!el || el.closest('#haa-box')) continue;
                const name = normalisierePlanetennamenText(el.getAttribute('data-planet-name') || text(el));
                if (name) return name;
            }
        }

        const kandidaten = Array.from(document.querySelectorAll('[id*="planet" i], [class*="planet" i]'))
            .filter(function (el) {
                if (!el || el.closest('#haa-box') || !istElementSichtbar(el)) return false;
                const r = el.getBoundingClientRect();
                return r.left >= 0 && r.left < 380 && r.top >= 0 && r.top < 170;
            })
            .map(function (el) {
                const r = el.getBoundingClientRect();
                return { name: normalisierePlanetennamenText(text(el)), top: r.top, left: r.left, flaeche: r.width * r.height };
            })
            .filter(function (k) { return !!k.name; })
            .sort(function (a, b) {
                return a.flaeche - b.flaeche || a.top - b.top || a.left - b.left;
            });
        if (kandidaten.length) return kandidaten[0].name;

        // Horizon zeigt den aktuellen Planeten stets links oben. Einige Layouts
        // versehen dieses sichtbare Namensfeld mit keiner planetenbezogenen
        // Klasse; deshalb gilt seine feste Position als letzte Rückfallebene.
        const linksOben = Array.from(document.querySelectorAll('a,span,div,td'))
            .filter(function (el) {
                if (!el || el.closest('#haa-box') || !istElementSichtbar(el)) return false;
                const r = el.getBoundingClientRect();
                return r.left >= 0 && r.left < 320 && r.top >= 0 && r.top < 100
                    && r.width >= 20 && r.width < 310 && r.height >= 10 && r.height < 55;
            })
            .map(function (el) {
                const r = el.getBoundingClientRect();
                return { name: normalisierePlanetennamenText(text(el)), top: r.top, left: r.left, flaeche: r.width * r.height };
            })
            .filter(function (k) { return !!k.name; })
            .sort(function (a, b) {
                return a.flaeche - b.flaeche || a.top - b.top || a.left - b.left;
            });
        if (linksOben.length) return linksOben[0].name;

        return 'Planet nicht erkannt';
    }

    function normalisierePlanetennamenText(roh) {
        const name = String(roh || '').replace(/\s+/g, ' ').trim();
        if (!name || name.length > 60) return '';
        if (/^(planet|planeten|planet wechseln|planet auswählen|aktueller planet)$/i.test(name)) return '';
        if (/planetarer bauplatz|eisenerz|mineral|treibstoff|population|energie|berichte|buddies|offline/i.test(name)) return '';
        if (/^[\d'.,:+()\s/-]+(?:\/h|k)?$/i.test(name)) return '';
        if (/^\d+(?:[.:/-]\d+)*$/.test(name)) return '';
        return name;
    }

    function istElementSichtbar(el) {
        if (!el || !el.getBoundingClientRect) return false;
        const r = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        return r.width > 0
            && r.height > 0
            && cs.display !== 'none'
            && cs.visibility !== 'hidden';
    }

    function leseZeitAusText(textWert, bevorzugtLaufend) {
        const t = String(textWert || '').replace(/\s+/g, ' ').trim();

        let m = null;
        if (bevorzugtLaufend) {
            m = t.match(/Zeit:\s*(\d+:\d{2}:\d{2}:\d{2}s?)/i);
        }
        if (!m) {
            m = t.match(/Bauzeit:\s*(\d+:\d{2}:\d{2}:\d{2}s?)/i);
        }
        if (!m) {
            m = t.match(/(\d+:\d{2}:\d{2}:\d{2}s?)/i);
        }

        return m ? m[1] : '';
    }

    function leseGebaeudeNameAusKopf(kopf) {
        if (!kopf) return '';

        const b = kopf.querySelector('b');
        if (b) {
            const clone = b.cloneNode(true);
            clone.querySelectorAll('.haa-watch-circle').forEach(function (el) {
                el.remove();
            });
            const name = normalisiereGebaeudename(text(clone));
            if (name) return name;
        }

        const clone = kopf.cloneNode(true);
        clone.querySelectorAll('.haa-watch-circle').forEach(function (el) {
            el.remove();
        });

        let roh = text(clone);
        roh = roh.replace(/\s*\([^)]*Ausbaustufe[^)]*\)\s*$/i, '').trim();
        roh = roh.replace(/\s*wird gebaut.*$/i, '').trim();
        return normalisiereGebaeudename(roh);
    }

    function findeKoerperZeileZumKopf(kopf) {
        const kopfZeile = kopf && kopf.closest ? kopf.closest('tr') : null;
        let el = kopfZeile ? kopfZeile.nextElementSibling : null;

        while (el) {
            if (el.classList && (el.classList.contains('BldClsBody')
                    || el.classList.contains('ResClsBody'))) {
                return el;
            }
            if (el.querySelector && el.querySelector('.BldClsRow, .ResClsRow')) {
                break;
            }
            el = el.nextElementSibling;
        }

        return null;
    }

    function istAktiverBauenButton(body) {
        if (!body) return null;

        const links = Array.from(body.querySelectorAll('a.SystemGfxButton'));
        return links.find(function (a) {
            const klassen = a.classList;
            return /^bauen$/i.test(text(a))
                && klassen.contains('Green')
                && !klassen.contains('SystemGfxButtonDisabled');
        }) || null;
    }

    function istLaufenderBau(kopf, body) {
        const gesamt = (text(kopf) + ' ' + text(body)).replace(/\s+/g, ' ');
        const hatWirdGebaut = /wird gebaut/i.test(gesamt);
        const hatAbbrechen = Array.from((body || document).querySelectorAll('a, button'))
            .some(function (el) { return /^abbrechen$/i.test(text(el)); });
        const hatZeit = /Zeit:\s*\d+:\d{2}:\d{2}:\d{2}s?/i.test(gesamt);

        return (hatWirdGebaut || hatAbbrechen) && hatZeit;
    }

    // HQ_COLONY_TOOLTIP_BEGIN — table supplied by Styl on 2026-10-30.
    const HAA_HQ_TOOLTIP_ORIGINAL = new WeakMap();
    function hqKoloniepunkte(stufe) {
        const punkte = [null,1,1,1,1,1,1,1,2,2,3,3,4,4,4,5,5,6,6,7,7,7,8,8,10];
        return Number.isInteger(stufe) && stufe >= 1 && stufe <= 24 ? punkte[stufe] : null;
    }
    function hqAusbauTooltip(angezeigteStufe, laufend) {
        if (!Number.isInteger(angezeigteStufe) || angezeigteStufe < 0) return '';
        const ziel = laufend ? angezeigteStufe : angezeigteStufe + 1;
        const vorher = hqKoloniepunkte(ziel - 1), nachher = hqKoloniepunkte(ziel);
        if (nachher === null) return '';
        const plus = vorher === null ? null : nachher - vorher;
        const wirkung = plus === null ? nachher + ' Koloniepunkt insgesamt'
            : plus > 0 ? '+' + plus + ' ' + (plus === 1 ? 'Koloniepunkt' : 'Koloniepunkte') + ' (insgesamt ' + nachher + ')'
            : 'kein zusätzlicher Koloniepunkt (insgesamt ' + nachher + ')';
        return 'Geplante Stufe ' + ziel + ' → ' + wirkung;
    }
    function aktualisiereHqKolonieTooltip(kopf, body) {
        const name = leseGebaeudeNameAusKopf(kopf);
        if (!/^(?:Hauptquartier|Headquarters?)(?:\s|\(|$)/i.test(name)) return;
        const level = ermittleTechTreeStufeAusKopf(kopf, true);
        const hinweis = hqAusbauTooltip(level, istLaufenderBau(kopf, body));
        const buttons = body && typeof body.querySelectorAll === 'function'
            ? Array.from(body.querySelectorAll('a,button,input[type="button"],input[type="submit"]')).filter(el => /^bauen$/i.test((el.tagName === 'INPUT' ? el.value : text(el)).trim()))
            : [istAktiverBauenButton(body)].filter(Boolean);
        const targets = [kopf, ...buttons];
        targets.forEach(function (element) {
            if (!HAA_HQ_TOOLTIP_ORIGINAL.has(element)) HAA_HQ_TOOLTIP_ORIGINAL.set(element, element.getAttribute('title'));
            const original = HAA_HQ_TOOLTIP_ORIGINAL.get(element);
            const title = [original, hinweis].filter(Boolean).join('\n');
            if (title) { if (element.getAttribute('title') !== title) element.setAttribute('title', title); }
            else if (element.hasAttribute('title')) element.removeAttribute('title');
        });
    }
    // HQ_COLONY_TOOLTIP_END

    function findeBauKandidaten() {
        const planet = findeAktuellenPlanetennamen();
        const kandidaten = [];
        const gesehen = {};

        const koepfe = Array.from(document.querySelectorAll('.BldClsRow'));

        koepfe.forEach(function (kopf) {
            if (!kopf || kopf.closest('#haa-box')) return;

            const body = findeKoerperZeileZumKopf(kopf);
            if (!body) return;

            const name = normalisiereGebaeudename(leseGebaeudeNameAusKopf(kopf));
            if (!name || name === 'Bauauftrag') return;

            aktualisiereHqKolonieTooltip(kopf, body);

            const laufend = istLaufenderBau(kopf, body);
            const bauenButton = istAktiverBauenButton(body);

            if (!laufend && !bauenButton) {
                return;
            }

            const zeit = leseZeitAusText(text(kopf) + ' ' + text(body), laufend);
            if (!zeit) return;

            const sekunden = zeitStringZuSekunden(zeit);
            if (sekunden === null) return;

            const titelEl = kopf.querySelector('b') || kopf;
            const key = planet.toLowerCase() + '|' + name.toLowerCase();

            if (gesehen[key]) return;
            gesehen[key] = true;

            const bereich = ermittleAktuellenBereich();
            const typ = bereich === 'forschung' || bereich === 'research'
                ? 'forschung'
                : 'bau';

            kandidaten.push({
                key: key,
                kopf: kopf,
                body: body,
                titelEl: titelEl,
                info: {
                    name: name,
                    gebaeude: name,
                    // Forschung ist global: kein Startplanet in Anzeige oder Zuordnung.
                    planet: typ === 'forschung' ? '' : planet,
                    bereich: bereich,
                    typ: typ,
                    status: laufend ? 'laeuft' : 'baubar',
                    modus: 'Ziel',
                    sekunden: laufend ? sekunden : null,
                    bauzeitSekunden: laufend ? null : sekunden,
                    zeitText: kuerzeZeitText(zeit),
                    sichtbar: true,
                    wartet: false,
                    quelle: laufend ? 'horizon-bld-laufend' : 'horizon-bld-baubar'
                }
            });
        });

        return kandidaten;
    }

    function entferneBauMarkierungen() {
        document.querySelectorAll('.haa-watch-circle').forEach(function (el) {
            el.remove();
        });
    }

    function setzeKreisAnTitel(kandidat, ziel) {
        const titelEl = kandidat && kandidat.titelEl;
        if (!titelEl || !titelEl.parentNode || istForschungsauftrag(kandidat.info)) return;

        const markiert = ziel && bauInfoPasstZuUeberwachung(kandidat.info, ziel);

        const btn = document.createElement('button');
        btn.className = 'haa-watch-circle';
        btn.type = 'button';
        btn.textContent = markiert ? '◉' : '○';
        btn.title = markiert
            ? 'Überwachung beenden: ' + kandidat.info.name
            : 'Diesen Bau überwachen: ' + kandidat.info.name + ' auf ' + kandidat.info.planet;

        btn.style.display = 'inline-flex';
        btn.style.alignItems = 'center';
        btn.style.justifyContent = 'center';
        btn.style.verticalAlign = 'middle';
        btn.style.marginRight = '6px';
        btn.style.width = '18px';
        btn.style.height = '18px';
        btn.style.lineHeight = '16px';
        btn.style.padding = '0';
        btn.style.borderRadius = '50%';
        btn.style.border = '1px solid #FFD27C';
        btn.style.background = '#211d18';
        btn.style.color = markiert ? '#7CFF7C' : '#FFD27C';
        btn.style.fontWeight = 'bold';
        btn.style.cursor = 'pointer';
        btn.style.boxShadow = '0 0 3px #000';

        btn.onclick = function (e) {
            e.preventDefault();
            e.stopPropagation();
            schalteAudioFrei();

            const aktuell = ladeBauUeberwachung();

            if (aktuell && bauInfoPasstZuUeberwachung(kandidat.info, aktuell)) {
                beendeBauUeberwachung();
            } else {
                speichereBauUeberwachung(kandidat.info);
            }

            baueBox();
            setTimeout(aktualisiereBauMarkierungen, 80);
        };

        titelEl.insertBefore(btn, titelEl.firstChild);
    }

    function aktualisiereBauMarkierungen() {
        entferneBauMarkierungen();

        let ziel = ladeBauUeberwachung();
        const kandidaten = findeBauKandidaten();

        // Forschung wird unabhängig vom Bauziel gespeichert. Dadurch können
        // Baualarm und Forschungsalarm gleichzeitig sichtbar und aktiv bleiben.
        const laufendeForschungen = kandidaten.filter(function (kandidat) {
            return kandidat.info.typ === 'forschung'
                && kandidat.info.status === 'laeuft'
                && Number.isFinite(Number(kandidat.info.sekunden));
        });

        if (laufendeForschungen.length === 1) {
            speichereForschungsUeberwachung(laufendeForschungen[0].info);
        }

        kandidaten.forEach(function (kandidat) {
            setzeKreisAnTitel(kandidat, ziel);
        });
    }


    /*
     * hasa 1.0.1b: Forschungsüberwachung läuft vollständig getrennt
     * von der Bauüberwachung. So können beide Aufträge parallel bestehen.
     */

    // ===== [HASA-31] Forschungsüberwachung und Seitenscan =====
    function ladeForschungsUeberwachung() {
        const daten = laden(STORAGE_FORSCHUNGSUEBERWACHUNG, null);
        if (!daten || typeof daten !== 'object' || Array.isArray(daten)) return null;

        const name = normalisiereGebaeudename(daten.name || '');
        if (!name || name === 'Bauauftrag') return null;

        const sekunden = berechneGespeicherteRestsekunden(daten);
        return Object.assign({}, daten, {
            typ: 'forschung',
            bereich: 'forschung',
            planet: '',
            name: name,
            gebaeude: name,
            sekunden: sekunden,
            zeitText: Number.isFinite(Number(sekunden)) ? formatSekunden(sekunden) : ''
        });
    }

    function speichereForschungsUeberwachung(info) {
        if (!info) return null;

        const alt = ladeForschungsUeberwachung();
        const name = normalisiereGebaeudename(info.name || info.gebaeude || 'Forschung');
        const sekundenRoh = Number(info.sekunden);
        const sekunden = Number.isFinite(sekundenRoh) ? Math.max(0, sekundenRoh) : null;
        const jetzt = Date.now();

        // Beim sekündlichen Seitenscan nicht jedes Mal den Startzeitpunkt erneuern.
        const gleicherAuftrag = alt && normalisiereGebaeudename(alt.name).toLowerCase() === name.toLowerCase();
        const ziel = {
            typ: 'forschung',
            bereich: 'forschung',
            planet: '',
            name: name,
            gebaeude: name,
            status: sekunden !== null ? 'laeuft' : 'vorgemerkt',
            sekunden: sekunden,
            zeitText: sekunden !== null ? formatSekunden(sekunden) : '',
            quelle: info.quelle || 'forschungsseite',
            gestartetAm: gleicherAuftrag ? (alt.gestartetAm || jetzt) : jetzt,
            ausgewaehltAm: gleicherAuftrag ? (alt.ausgewaehltAm || jetzt) : jetzt,
            zuletztGesehen: jetzt,
            restBasisSekunden: sekunden,
            restBasisZeit: jetzt,
            letzteLiveSekunden: sekunden
        };

        speichern(STORAGE_FORSCHUNGSUEBERWACHUNG, ziel);
        return ziel;
    }

    function beendeForschungsUeberwachung() {
        speichern(STORAGE_FORSCHUNGSUEBERWACHUNG, null);
        if (HAA_FORSCHUNGSALARM_TIMER) {
            clearInterval(HAA_FORSCHUNGSALARM_TIMER);
            HAA_FORSCHUNGSALARM_TIMER = null;
        }
    }

    function migriereAlteForschungsUeberwachung() {
        const alt = laden(STORAGE_BAUUEBERWACHUNG, null);
        if (!istForschungsauftrag(alt)) return;
        const sekunden = berechneGespeicherteRestsekunden(alt);
        if (!ladeForschungsUeberwachung() && alt.status === 'laeuft' && sekunden > 0) {
            speichereForschungsUeberwachung({ ...alt, sekunden });
        }
        beendeBauUeberwachung();
    }

    function findeLaufendeForschungAusSeite() {
        const bodyText = document.body ? document.body.innerText : '';
        if (!bodyText) return null;

        const zeilen = bodyText.split(/\n+/)
            .map(function (z) { return z.replace(/\s+/g, ' ').trim(); })
            .filter(Boolean);
        const zeitRe = /(\d+:\d{2}:\d{2}:\d{2}s?)/;

        // Sicherster Hinweis auf der Imperiumsübersicht:
        // "Forschungsauftrag: Solarenergietechnik 9 0:02:29:53s"
        for (let i = 0; i < zeilen.length; i++) {
            if (!/Forschungsauftrag\s*:/i.test(zeilen[i])) continue;

            let gesamt = zeilen[i];
            for (let j = 1; j <= 2 && i + j < zeilen.length; j++) {
                if (!zeitRe.test(gesamt)) gesamt += ' ' + zeilen[i + j];
            }

            const m = gesamt.match(/Forschungsauftrag\s*:\s*(.+?)\s+(\d+:\d{2}:\d{2}:\d{2}s?)(?:\s|$)/i);
            if (!m) continue;

            const name = normalisiereGebaeudename(m[1]);
            const sekunden = zeitStringZuSekunden(m[2]);
            if (!name || sekunden === null) continue;

            return {
                typ: 'forschung',
                bereich: 'forschung',
                planet: '',
                name: name,
                gebaeude: name,
                status: 'laeuft',
                modus: 'Ziel',
                sekunden: sekunden,
                zeitText: kuerzeZeitText(m[2]),
                sichtbar: true,
                wartet: false,
                quelle: 'forschungsauftrag-zeile'
            };
        }

        return null;
    }

    function findeForschungsZeitInEreignissen(ziel) {
        if (!ziel || !ziel.name) return null;

        const name = normalisiereGebaeudename(ziel.name);
        const nameRe = new RegExp(escapeRegExp(name), 'i');
        const zeitRe = /(\d+:\d{2}:\d{2}:\d{2}s?)/g;
        const kandidaten = [];

        function fuegeKandidatHinzu(t, quelle, prioritaet) {
            if (!t || t.length > 300 || !nameRe.test(t)) return;

            const treffer = Array.from(t.matchAll(zeitRe));
            if (!treffer.length) return;

            // Eine Horizon-Ereigniszeile enthält normalerweise genau eine Zeit.
            // Enthält ein großer Container mehrere Zeiten, ist er als Uhrquelle
            // ungeeignet und wird bewusst verworfen.
            if (treffer.length !== 1) return;

            const sekunden = zeitStringZuSekunden(treffer[0][1]);
            if (sekunden === null) return;

            kandidaten.push({
                sekunden: sekunden,
                zeitText: kuerzeZeitText(treffer[0][1]),
                quelle: quelle,
                prioritaet: prioritaet,
                textLaenge: t.length
            });
        }

        // 1. Vorrang: echte Tabellenzeilen der Ereignisliste.
        Array.from(document.querySelectorAll('tr')).forEach(function (el) {
            if (!el || el.closest('#haa-box')) return;
            fuegeKandidatHinzu(text(el), 'ereignis-tabellenzeile', 1);
        });

        // 2. Danach nur kleine, zeilenartige Elemente. Keine großen DIV-Container,
        // weil diese mehrere Countdown-Zeiten enthalten und früher z. B. 9:09
        // vom Bauauftrag fälschlich als Forschungszeit lieferten.
        Array.from(document.querySelectorAll('li, p, td, [class*="event" i], [id*="event" i]')).forEach(function (el) {
            if (!el || el.closest('#haa-box')) return;
            const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
            if (r && r.height > 80) return;
            fuegeKandidatHinzu(text(el), 'ereignis-zeilenelement', 2);
        });

        // 3. Sicherer Text-Fallback: sichtbare Zeilen einzeln prüfen.
        if (document.body) {
            document.body.innerText.split(/\n+/)
                .map(function (z) { return z.replace(/\s+/g, ' ').trim(); })
                .filter(Boolean)
                .forEach(function (zeile) {
                    fuegeKandidatHinzu(zeile, 'ereignis-textzeile', 3);
                });
        }

        if (!kandidaten.length) return null;

        // Nicht die kleinste Zeit gewinnt, sondern die eindeutigste Horizon-Zeile.
        // Bei gleicher Quelle ist die kürzere Textzeile spezifischer.
        kandidaten.sort(function (a, b) {
            if (a.prioritaet !== b.prioritaet) return a.prioritaet - b.prioritaet;
            return a.textLaenge - b.textLaenge;
        });

        return kandidaten[0];
    }

    function aktualisiereForschungsStatus() {
        let ziel = ladeForschungsUeberwachung();

        // Auf der Imperiumsübersicht steht die laufende Forschung ausdrücklich
        // hinter "Forschungsauftrag:". Diese Zeile hat Vorrang und funktioniert
        // unabhängig von den CSS-Klassen der Ereignisliste.
        const direkt = findeLaufendeForschungAusSeite();
        if (direkt) {
            ziel = speichereForschungsUeberwachung(direkt);
        }

        // Auf der Forschungsseite übernimmt HASA die einzige laufende Forschung automatisch.
        const liveKandidaten = findeBauKandidaten().filter(function (kandidat) {
            return kandidat.info.typ === 'forschung'
                && kandidat.info.status === 'laeuft'
                && Number.isFinite(Number(kandidat.info.sekunden));
        });
        if (liveKandidaten.length === 1) {
            ziel = speichereForschungsUeberwachung(liveKandidaten[0].info);
        }

        if (!ziel) return null;

        // Auf allen Seiten wird anschließend die Ereignisliste als Horizon-Uhr benutzt.
        const ereignis = findeForschungsZeitInEreignissen(ziel);
        if (ereignis) {
            const jetzt = Date.now();
            const neu = Object.assign({}, ziel, {
                status: 'laeuft',
                sekunden: ereignis.sekunden,
                zeitText: formatSekunden(ereignis.sekunden),
                sichtbar: true,
                quelle: 'ereignisliste',
                zuletztGesehen: jetzt,
                restBasisSekunden: ereignis.sekunden,
                restBasisZeit: jetzt,
                letzteLiveSekunden: ereignis.sekunden
            });
            speichern(STORAGE_FORSCHUNGSUEBERWACHUNG, neu);
            return neu;
        }

        const lokal = berechneGespeicherteRestsekunden(ziel);
        return Object.assign({}, ziel, {
            sekunden: lokal,
            zeitText: Number.isFinite(Number(lokal)) ? formatSekunden(lokal) : '',
            sichtbar: false,
            quelle: 'lokaler-fortlauf'
        });
    }

    function baueForschungsalarmHtml(forschung) {
        let html = '';
        html += '<div style="margin-top:2px;">';

        if (forschung) {
            html += '<div style="margin-top:6px;padding:7px;border:1px solid #3f3a32;border-radius:4px;">';
            html += '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">';
            html += '<div><div style="font-weight:bold;font-size:14px;">' + esc(forschung.name) + '</div>';
            html += '<div id="haa-forschungsalarm-rest" style="margin-top:3px;color:#7CFF7C;font-weight:bold;">'
                + esc(Number.isFinite(Number(forschung.sekunden)) ? formatSekunden(forschung.sekunden) : 'wartet')
                + '</div></div>';
            html += '<button id="haa-forschungsziel-kreis" type="button" title="Forschungsüberwachung beenden" '
                + 'style="width:22px;height:22px;border-radius:50%;border:2px solid #FFD27C;'
                + 'background:#211d18;color:#FFD27C;cursor:pointer;">◉</button>';
            html += '</div></div>';
        } else {
            html += '<div style="margin-top:5px;color:#aaa;font-size:12px;">Keine laufende Forschung erkannt.</div>';
        }
        html += '</div>';
        return html;
    }

    function starteForschungsAnzeigeTicker() {
        if (HAA_FORSCHUNGSANZEIGE_TIMER) clearInterval(HAA_FORSCHUNGSANZEIGE_TIMER);
        HAA_FORSCHUNGSANZEIGE_TIMER = setInterval(function () {
            const el = document.getElementById('haa-forschungsalarm-rest');
            if (!el) return;
            const aktuell = aktualisiereForschungsStatus();
            el.textContent = aktuell && Number.isFinite(Number(aktuell.sekunden))
                ? formatSekunden(aktuell.sekunden)
                : 'unbekannt';
        }, 1000);
    }

    function starteForschungsalarmWennNoetig() {
        if (HAA_FORSCHUNGSALARM_TIMER) clearInterval(HAA_FORSCHUNGSALARM_TIMER);
        if (!ladeForschungsUeberwachung()) return;

        HAA_FORSCHUNGSALARM_TIMER = setInterval(function () {
            const aktuell = aktualisiereForschungsStatus();
            if (!aktuell || !Number.isFinite(Number(aktuell.sekunden))) return;

            // Forschungsalarm: kein minutenfrüher Voralarm. Nur der Hauptalarm
            // kurz vor dem sichtbaren Ende bleibt aktiv.
            if (aktuell.sekunden <= HASA_ALARM_VORLAUF_SEKUNDEN) {
                loeseBaualarmAus(aktuell);
                beendeForschungsUeberwachung();
                setTimeout(baueBox, 300);
            }
        }, 1000);
    }

    function verbindeForschungsalarmButtons(forschung, neuAufbauen) {
        starteForschungsAnzeigeTicker();
        starteForschungsalarmWennNoetig();
        const btn = document.getElementById('haa-forschungsziel-kreis');
        if (btn) {
            btn.onclick = function () {
                beendeForschungsUeberwachung();
                neuAufbauen();
            };
        }
    }

    let HAA_SEITENSCAN_TIMER = null;

    function planeTechTreeSeitenscan(verzoegerung) {
        if (!istHasaFuerSitzungAktiv()) return;
        clearTimeout(HAA_SEITENSCAN_TIMER);
        speichern(STORAGE_SEITENSCAN_STATUS, { state: 'red', message: 'sichtbare Horizon-Daten werden eingelesen', at: Date.now() });
        HAA_SEITENSCAN_TIMER = setTimeout(function () {
            planeHasaHintergrundarbeit('planungsstand', function(){
            const bereich = ermittleAktuellenBereich();
            const istDatenSeite = bereich === 'research' || bereich === 'forschung'
                || bereich === 'building' || bereich === 'gebäude' || bereich === 'shipyard';
            speichern(STORAGE_SEITENSCAN_STATUS, { state: 'green', message: istDatenSeite ? 'sichtbare Horizon-Daten aktuell' : 'bereit', at: Date.now() });
            baueBox();
            });
        }, Number(verzoegerung) || 350);
    }

    function istHorizonKlappkopf(element) {
        if (!element || !element.closest) return false;
        if (element.closest('#haa-box')) return false;
        return !!element.closest(
            '.BldContainerHeadBox, .ResContainerHeadBox, '
            + '.BldAccordionHead, .ResAccordionHead, '
            + '[class*="AccordionHead"], [class*="ContainerHeadBox"]'
        );
    }

    function installiereAutomatischenSeitenscan() {
        if (document.documentElement.dataset.hasaSeitenscan === '1') return;
        document.documentElement.dataset.hasaSeitenscan = '1';
        document.addEventListener('click',hasaGebaeudeAbrissKlick,true);
        document.addEventListener('click',hasaGebaeudeResetKlick,true);
        document.addEventListener('click',hasaGebaeudeWarnungBestaetigen,true);

        document.addEventListener('click', function (event) {
            if (!istHorizonKlappkopf(event.target)) return;

            // Horizon klappt den Inhalt erst nach dem Klick auf. Zwei kurze
            // Nachscans erfassen sowohl sofort vorhandene als auch verzögert
            // eingesetzte Zeilen, ohne andere Horizon-Seiten abzurufen.
            planeTechTreeSeitenscan(250);
            setTimeout(function () { planeTechTreeSeitenscan(150); }, 650);
        }, true);
    }


    // ===== [HASA-32] Adressbuch: passive Auswertung von Spielinformationen =====
/* HASA address evidence: passive DOM reading only; never follows game action links. */
const HasaAddress = (() => {
    const clean = x => String(x || '').replace(/\s+/gu,' ').trim();
    const key = x => clean(x).normalize('NFC').toLocaleLowerCase('de');
    function position(g,s,o) {
        if(!/^\d+$/.test(String(g)) || !/^\d+$/.test(String(s)))return null;
        g=Number(g);s=Number(s);o=o==null?null:Number(o);
        return g>=1&&g<=255&&s>=0&&s<=999&&(o===null||(Number.isInteger(o)&&o>=1&&o<=255))?{galaxy:g,system:s,orbit:o}:null;
    }
    function planetLink(a,base) {
        try {const u=new URL(a.getAttribute('href'),base);
            if(u.origin!==new URL(base).origin||u.searchParams.get('cmd')!=='galaxy'||u.searchParams.get('subcmd')!=='galaxy')return null;
            return position(u.searchParams.get('galaxy'),u.searchParams.get('system'),u.searchParams.get('planet'));
        }catch(_){return null;}
    }
    function playerId(row,base) {
        const ids=new Set();
        for(const a of row.querySelectorAll('a[href]'))try{const u=new URL(a.getAttribute('href'),base);
            if(u.origin!==new URL(base).origin)continue;
            // u_id in bounty links uses another namespace; never merge it with message user_id.
            for(const k of ['user_id','sender_id']){const n=u.searchParams.get(k);if(n&&/^\d+$/.test(n)&&Number(n)>0)ids.add(Number(n));}
        }catch(_){}
        return ids.size===1?[...ids][0]:null;
    }
    function buddies(doc,base,at) {
        const rows=[];
        for(const span of doc.querySelectorAll('span.MessageBuddyFriend,span.MessageBuddyEnemy')){
            const a=[...span.querySelectorAll('a[href]')].find(a=>planetLink(a,base));if(!a)continue;
            const pos=planetLink(a,base);let before='';
            for(const n of span.childNodes){if(n===a)break;before+=n.textContent;}
            const name=clean(before.replace(/\s*\(online\)\s*/gi,' ').replace(/\s*-\s*$/,''));if(!name)continue;
            const tr=span.closest('tr');rows.push({...pos,name,planet:clean(a.textContent),game_id:tr?playerId(tr,base):null,source:3,kind:'listed_planet',observed_at:at});
        }return rows;
    }
    function stpl(doc,base,scan,at) {
        if(!scan||scan.state!=='visible'||!scan.safeToStore)return [];
        const trs=[...doc.querySelectorAll('table.OrbitTable tr')];
        return (scan.planets||[]).filter(p=>p.type==='STPL'&&clean(p.ruler)).map(p=>{
            const tr=trs.find(t=>clean(t.querySelectorAll('td')[0]?.textContent)===String(p.orbit));
            return {...position(scan.galaxy,scan.system,p.orbit),name:clean(p.ruler),planet:clean(p.name),game_id:tr?.querySelectorAll('td')[3]?playerId(tr.querySelectorAll('td')[3],base):null,source:2,kind:'stpl',observed_at:at};
        }).filter(r=>r.galaxy);
    }
    function roster(doc,base,at) {
        let u;try{u=new URL(base);}catch(_){return null;}
        if(u.searchParams.get('cmd')!=='hitlist')return null;
        const selects=[...doc.querySelectorAll('select')];
        const selected=selects.map(s=>s.selectedOptions?.[0]||s.querySelector('option[selected]')||s.querySelector('option'));
        if(!selected.some(o=>o&&o.getAttribute('value')?.startsWith(':player:total:'))||selected.some(o=>o?.getAttribute('value')&&!/^:player:total:\d+$/.test(o.getAttribute('value'))))return null;
        const rows=[];
        for(const tr of doc.querySelectorAll('.StatWrapper tr')){
            const c=[...tr.querySelectorAll('td')];if(c.length!==9||!/^\d+$/.test(clean(c[0].textContent)))continue;
            const name=clean(c[1].textContent);if(name)rows.push({name,game_id:playerId(c[1],base),rank:Number(clean(c[0].textContent)),account:clean(c[4].textContent),observed_at:at});
        }
        const allOptions=selects.flatMap(s=>[...s.querySelectorAll('option')]).filter(o=>/^\d+\s*-\s*\d+$/.test(clean(o.textContent)));
        const ranks=rows.map(r=>r.rank).sort((a,b)=>a-b);
        const complete=allOptions.length===1&&ranks.length>0&&ranks[0]===1&&ranks.every((n,i)=>n===i+1)&&new Set(rows.map(r=>key(r.name))).size===rows.length;
        return rows.length?{players:rows,complete,observed_at:at}:null;
    }
    function magazine(doc,edition,at) {
        if(doc.querySelector('parsererror')||doc.documentElement?.nodeName!=='ROOT')throw new Error('invalid_magazine_xml');
        const rows=[];
        for(const a of doc.querySelectorAll('NEWSARTICLE[type="PLAYERNEW"]')){
            const text=clean([...a.querySelectorAll('TEXT')].map(e=>e.textContent).join(' '));
            const m=text.match(/Position (\d+):(\d+):(\d+).*?zufolge ist (.*?) der Herrscher.*?Zivilisation von (.*?) die Schwelle/u);
            if(!m)continue;const pos=position(m[1],m[2],m[3]);if(!pos)continue;
            rows.push({...pos,name:clean(m[4]),planet:clean(m[5]),game_id:null,source:1,kind:'founding',event_time:clean(a.getAttribute('date')),edition,observed_at:at});
        }return rows;
    }
    function comparison(players,evidence) {
        return players.map(p=>{
            const byName=evidence.filter(e=>key(e.name)===key(p.name));
            const ids=new Set(byName.map(e=>e.game_id).filter(Boolean));
            const matches=p.game_id?evidence.filter(e=>e.game_id===p.game_id||(!e.game_id&&key(e.name)===key(p.name))):ids.size<=1?byName:[];
            return {...p,status:ids.size>1&&!p.game_id?'identity_conflict':matches.length&&!matches.some(e=>e.kind!=='founding')?'historical_only':matches.some(e=>e.orbit!=null)?'planet_known':matches.length?'system_known':'address_missing'};
        });
    }
    return {clean,key,position,planetLink,playerId,buddies,stpl,roster,magazine,comparison};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HasaAddress;


    // ===== [HASA-33] Adressbuch: Übertragung und Warteschlange =====
    // ADDRESS_AUTOMATION_BEGIN
    let HAA_ADDRESS_TIMER=null,HAA_ADDRESS_BUSY=false,HAA_ADDRESS_NEXT=0;
    function hasaAddressStoreKey(owner){return 'hasa_address_evidence_v1_r'+HASA_RUNDE+'_u'+owner;}
    function hasaAddressDocuments(){
        const docs=[],seen=new Set();function add(d){if(!d||seen.has(d))return;seen.add(d);docs.push(d);for(const f of d.querySelectorAll('frame,iframe'))try{add(f.contentDocument);}catch(_){}}
        add(document);return docs;
    }
    async function hasaAddressPost(body,owner){
        if(!hasaAddressActive()||String(HAA_SERVER_AUTH.userId)!==String(owner)||!hasaServerSchreibbereit())throw new Error('Anmeldung fehlt');
        return hasaJsonRequest({url:HASA_ADDRESS_API,method:'POST',headers:{'Accept':'application/json','Content-Type':'application/json','X-HASA-Key':galascannerApiSchluessel(false),'X-HASA-CSRF':HAA_SERVER_AUTH.csrf},data:JSON.stringify({round:HASA_RUNDE,expected_user_id:Number(owner),...body})});
    }
    async function hasaAddressTick(){
        if(HAA_ADDRESS_BUSY||!hasaAddressActive())return;HAA_ADDRESS_BUSY=true;
        try{
            await aktualisiereHasaServerAnmeldung(false);if(!hasaServerSchreibbereit())return;
            if(!location.pathname.startsWith(HASA_CONFIG.STATISTIK_PFAD))GM_setValue('hasa_address_active_until',Date.now()+45000);
            const owner=String(HAA_SERVER_AUTH.userId),storage=hasaAddressStoreKey(owner),at=new Date().toISOString();
            const old=laden(storage,{pending:[],sent:{}}),state=old&&Array.isArray(old.pending)?old:{pending:[],sent:{}};
            const add=rows=>{for(const r of rows){const identity=prdrHash(JSON.stringify([r.source,r.kind,r.game_id,r.name,r.galaxy,r.system,r.orbit,r.planet,r.event_time||null]));
                if(state.sent[identity]&&Date.now()-state.sent[identity]<86400000)continue;
                if(!state.pending.some(x=>x.identity===identity))state.pending.push({identity,row:r});}speichern(storage,state);};
            for(const doc of hasaAddressDocuments()){
                const base=doc.location?.href||window.location.href;
                add(HasaAddress.buddies(doc,base,at));
                if(doc===document)add(HasaAddress.stpl(doc,base,leseGalaxiesystemAusSichtbarerSeite(),at));
                const roster=HasaAddress.roster(doc,base,at);if(roster){const h=prdrHash(JSON.stringify([roster.complete,roster.players.map(p=>[p.name,p.game_id,p.rank])]));
                    if(state.rosterHash!==h||!state.rosterAt||Date.now()-state.rosterAt>86400000){await hasaAddressPost({action:'roster',roster},owner);state.rosterHash=h;state.rosterAt=Date.now();}}
            }
            // Persist unsent observations before attempting transfer; retry after authentication/network errors.
            if(state.pending.length>2000)console.warn('HASA Adressbuch: viele Nachweise warten auf Übertragung.');speichern(storage,state);
            if(state.pending.length){const batch=state.pending.slice(0,100);const ack=await hasaAddressPost({action:'evidence',records:batch.map(x=>x.row)},owner);
                if(ack.stored!==batch.length)throw new Error('Adressbuch: unvollständige Speicherbestätigung');
                for(const x of batch)state.sent[x.identity]=Date.now();state.pending.splice(0,batch.length);
                state.sent=Object.fromEntries(Object.entries(state.sent).filter(([,t])=>Date.now()-t<7*86400000));speichern(storage,state);}
            if(!location.pathname.startsWith(HASA_CONFIG.STATISTIK_PFAD)&&Date.now()>=HAA_ADDRESS_NEXT){HAA_ADDRESS_NEXT=Date.now()+3600000;await hasaAddressMagazine(owner);}
        }catch(error){console.warn('HASA Adressbuch:',error.message);}finally{HAA_ADDRESS_BUSY=false;}
    }


    // ===== [HASA-34] GalaxyMag: Archiv, Import und Leseansicht =====
    function holeHasaMagazinServerdatei(datei) {
        return new Promise((resolve, reject) => {
            const fehler = () => reject(new Error('Das gemeinsame GalaxyMag-Archiv ist gerade nicht erreichbar.'));
            GM_xmlhttpRequest({
                method: 'GET',
                url: HASA_MAGAZIN_ARCHIV + datei,
                anonymous: true,
                responseType: 'arraybuffer',
                timeout: 5000,
                onload: antwort => {
                    if (antwort.status >= 200 && antwort.status < 300 && antwort.response) resolve(antwort.response);
                    else fehler();
                },
                onerror: fehler,
                ontimeout: fehler,
                onabort: fehler
            });
        });
    }

    async function holeHasaMagazinArchivkopie(datei) {
        const antwort = await fetch(HASA_MAGAZIN_ARCHIV_KOPIE + datei, {
            credentials: 'omit',
            signal: AbortSignal.timeout(10000)
        });
        if (!antwort.ok) throw new Error('Das gemeinsame GalaxyMag-Archiv ist gerade nicht erreichbar.');
        return antwort.arrayBuffer();
    }

    function leseHasaMagazinArchivindex(bytes) {
        const { ausgaben } = JSON.parse(new TextDecoder().decode(bytes));
        if (!Array.isArray(ausgaben) || !ausgaben.length || !ausgaben.every(zeit => /^\d{12}$/.test(zeit))) {
            throw new Error('Der Index des gemeinsamen GalaxyMag-Archivs ist ungültig.');
        }
        return ausgaben.map(zeit => 'index_' + zeit + '.xml');
    }
    const HASA_MAGAZIN_DATEI = /^index_(\d{4})(\d{2})(\d{2})\d{4}\.xml$/;

    async function holeHasaMagazinBytes(datei) {
        const antwort = await fetch(new URL(datei, HASA_MAGAZIN_URL), {
            credentials: 'omit',
            signal: AbortSignal.timeout(20000)
        });
        if (antwort.status === 404) throw new Error('Diese GalaxyMag-Datei ist nicht verfügbar.');
        if (!antwort.ok) throw new Error('GalaxyMag ist gerade nicht erreichbar (HTTP ' + antwort.status + ').');
        return antwort.arrayBuffer();
    }

    function dekodiereHasaMagazin(bytes) {
        try {
            return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch (_) {
            return new TextDecoder('iso-8859-15').decode(bytes);
        }
    }

    async function ladeHasaMagazinDatei(datei) {
        return dekodiereHasaMagazin(await holeHasaMagazinBytes(datei));
    }

    function leseHasaMagazinArchiv(bytes) {
        const view = new DataView(bytes);
        // Das ZIP-Verzeichnis enthält Namen und Größen, ohne alle Ausgaben entpacken zu müssen.
        let ende = view.byteLength - 22;
        const untergrenze = Math.max(0, ende - 65535);
        for (; ende >= untergrenze; ende--) {
            if (view.getUint32(ende, true) === 0x06054b50
                && ende + 22 + view.getUint16(ende + 20, true) === view.byteLength) break;
        }
        if (ende < untergrenze || view.getUint16(ende + 4, true) || view.getUint16(ende + 6, true)) {
            throw new Error('Das GalaxyMag-Jahresarchiv ist kein lesbares ZIP.');
        }
        const ausgaben = new Map();
        const decoder = new TextDecoder();
        const anzahl = view.getUint16(ende + 10, true);
        let offset = view.getUint32(ende + 16, true);
        for (let i = 0; i < anzahl; i++) {
            if (offset + 46 > ende || view.getUint32(offset, true) !== 0x02014b50) {
                throw new Error('Das GalaxyMag-Archivverzeichnis ist beschädigt.');
            }
            const namenlaenge = view.getUint16(offset + 28, true);
            const naechster = offset + 46 + namenlaenge + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
            if (naechster > ende) throw new Error('Das GalaxyMag-Archivverzeichnis ist unvollständig.');
            const name = decoder.decode(new Uint8Array(bytes, offset + 46, namenlaenge)).split('/').pop();
            if (HASA_MAGAZIN_DATEI.test(name)) {
                ausgaben.set(name, {
                    verfahren: view.getUint16(offset + 10, true),
                    laenge: view.getUint32(offset + 20, true),
                    original: view.getUint32(offset + 24, true),
                    position: view.getUint32(offset + 42, true)
                });
            }
            offset = naechster;
        }
        return { bytes, ausgaben };
    }

    async function entpackeHasaMagazinAusgabe(archiv, datei) {
        const eintrag = archiv.ausgaben.get(datei);
        const view = new DataView(archiv.bytes);
        const kopf = eintrag.position;
        if (kopf + 30 > view.byteLength || view.getUint32(kopf, true) !== 0x04034b50) {
            throw new Error('Die verpackte GalaxyMag-Ausgabe ist beschädigt.');
        }
        const beginn = kopf + 30 + view.getUint16(kopf + 26, true) + view.getUint16(kopf + 28, true);
        if (beginn + eintrag.laenge > view.byteLength || eintrag.original > 2 * 1024 * 1024) {
            throw new Error('Die verpackte GalaxyMag-Ausgabe hat eine ungültige Größe.');
        }
        const daten = new Uint8Array(archiv.bytes, beginn, eintrag.laenge);
        if (eintrag.verfahren === 0) return dekodiereHasaMagazin(daten);
        if (eintrag.verfahren !== 8) throw new Error('Dieses GalaxyMag-ZIP verwendet eine unbekannte Kompression.');
        let entpacker;
        try {
            entpacker = new DecompressionStream('deflate-raw');
        } catch (_) {
            throw new Error('Dieser Browser unterstützt das Entpacken der GalaxyMag-Jahresarchive nicht.');
        }
        const bytes = await new Response(new Blob([daten]).stream().pipeThrough(entpacker)).arrayBuffer();
        if (bytes.byteLength !== eintrag.original) throw new Error('Die entpackte GalaxyMag-Ausgabe ist unvollständig.');
        return dekodiereHasaMagazin(bytes);
    }

    function oeffneHasaMagazinSpeicher() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('hasa-galaxymag', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('ausgaben', { keyPath: 'datei' });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(new Error('Der GalaxyMag-Speicher ist gerade belegt.'));
        });
    }

    function leseHasaMagazinSpeicher(db, abfrage) {
        return new Promise((resolve, reject) => {
            const request = abfrage(db.transaction('ausgaben').objectStore('ausgaben'));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    function speichereHasaMagazinAusgaben(db, ausgaben) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction('ausgaben', 'readwrite');
            const store = tx.objectStore('ausgaben');
            let neu = 0;
            tx.oncomplete = () => resolve(neu);
            tx.onabort = () => reject(tx.error || new Error('Das Speichern wurde abgebrochen.'));
            for (const ausgabe of ausgaben) {
                const request = store.add(ausgabe);
                request.onsuccess = () => neu++;
                request.onerror = event => {
                    // Bereits gespeicherte Originale behalten, auch bei einem erneuten Import.
                    if (request.error.name === 'ConstraintError') {
                        event.preventDefault();
                        event.stopPropagation();
                    }
                };
            }
        });
    }

    async function leseHasaMagazinImport(datei) {
        if (HASA_MAGAZIN_DATEI.test(datei.name)) {
            const xml = dekodiereHasaMagazin(await datei.arrayBuffer());
            leseHasaMagazinArtikel(xml);
            return [{ datei: datei.name, xml }];
        }
        if (!/\.zip$/i.test(datei.name)) throw new Error('Bitte ein Jahres-ZIP oder eine GalaxyMag-Original-XML auswählen.');
        const archiv = leseHasaMagazinArchiv(await datei.arrayBuffer());
        if (!archiv.ausgaben.size) throw new Error('Das ZIP enthält keine GalaxyMag-Ausgaben.');
        const ausgaben = [];
        for (const name of archiv.ausgaben.keys()) {
            const xml = await entpackeHasaMagazinAusgabe(archiv, name);
            leseHasaMagazinArtikel(xml);
            ausgaben.push({ datei: name, xml });
        }
        return ausgaben;
    }

    function hasaMagazinDatum(datei) {
        const [, jahr, monat, tag] = datei.match(HASA_MAGAZIN_DATEI);
        return jahr + '-' + monat + '-' + tag;
    }

    function hasaMagazinElement(tag, text) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function leseHasaMagazinArtikel(xml) {
        const parser = new DOMParser();
        let doc = parser.parseFromString(xml, 'application/xml');
        if (doc.querySelector('parsererror')) {
            // Ältere Ausgaben enthalten teils HTML-Entities, nackte & oder „<3“ in Texten.
            const korrigiert = xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>|&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)(?:[A-Za-z][A-Za-z0-9]+;)?|<(?=\d)/g, fund => {
                if (fund.startsWith('<![')) return fund;
                if (fund === '<') return '&lt;';
                const text = fund === '&' ? fund
                    : parser.parseFromString('<textarea>' + fund + '</textarea>', 'text/html').querySelector('textarea').value;
                return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
                    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
            });
            doc = parser.parseFromString(korrigiert, 'application/xml');
        }
        if (doc.documentElement?.nodeName !== 'ROOT' || doc.querySelector('parsererror')) {
            throw new Error('Die Ausgabe konnte nicht als GalaxyMag-XML gelesen werden.');
        }
        return Array.from(doc.querySelectorAll('NEWSARTICLE'));
    }

    function zeigeHasaMagazinArtikel(artikel) {
        const ausgabe = hasaMagazinElement('article');
        ausgabe.append(
            hasaMagazinElement('h3', artikel.querySelector('HEAD')?.textContent.trim() || 'Meldung'),
            hasaMagazinElement('p', artikel.getAttribute('date') || '')
        );
        for (const block of artikel.querySelectorAll('TEXT, TABLECAPTION, NEWSTABLE')) {
            if (block.tagName !== 'NEWSTABLE') {
                ausgabe.append(hasaMagazinElement(block.tagName === 'TEXT' ? 'p' : 'h4', block.textContent.trim()));
                continue;
            }
            const rahmen = hasaMagazinElement('div');
            rahmen.className = 'haa-mag-tabelle';
            const tabelle = hasaMagazinElement('table');
            for (const zeile of block.querySelectorAll('ROW')) {
                const tr = tabelle.insertRow();
                for (const spalte of zeile.querySelectorAll('CELL')) {
                    const td = tr.insertCell();
                    td.textContent = spalte.textContent.trim();
                    const breite = Number(spalte.getAttribute('COLSPAN') || spalte.getAttribute('colspan'));
                    if (Number.isInteger(breite) && breite > 1 && breite <= 100) td.colSpan = breite;
                }
            }
            rahmen.append(tabelle);
            ausgabe.append(rahmen);
        }
        return ausgabe;
    }

    function oeffneHasaMagazin() {
        const vorher = document.getElementById('haa-magazin');
        if (vorher) {
            vorher.focus();
            return;
        }
        const dialog = hasaMagazinElement('dialog');
        dialog.id = 'haa-magazin';
        dialog.setAttribute('aria-labelledby', 'haa-magazin-titel');
        dialog.innerHTML = `
            <style>
                #haa-magazin{box-sizing:border-box;width:min(760px,94vw);height:min(88vh,900px);overflow:hidden;padding:0;border:1px solid #8692a4;border-radius:10px;background:#18202c;color:#f0f3f8;font:16px/1.5 system-ui}
                #haa-magazin[open]{display:flex;flex-direction:column}
                #haa-magazin::backdrop{background:#0009}
                #haa-magazin header{padding:10px 16px;border-bottom:1px solid #586578;flex:none}
                #haa-magazin header>div,#haa-magazin nav,#haa-magazin form{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}
                #haa-magazin header>div:first-child{justify-content:space-between}
                #haa-magazin h2,#haa-magazin h3,#haa-magazin h4{color:#f3d48f;margin:.35em 0}
                #haa-magazin button,#haa-magazin input,#haa-magazin select{font:inherit;padding:5px 9px;border:1px solid #8997aa;border-radius:5px;background:#2d3a4b;color:#fff;color-scheme:dark;cursor:pointer;max-width:100%}
                #haa-magazin button:disabled{opacity:.55;cursor:default}
                #haa-magazin [data-mag-status]{margin:4px 0 0}
                #haa-magazin [data-mag-ausgabe]{flex:1;min-height:0;overflow:auto;padding:0 16px 16px;overscroll-behavior:contain}
                #haa-magazin article{border-bottom:1px solid #586578;padding:8px 0}
                #haa-magazin .haa-mag-tabelle{overflow:auto}
                #haa-magazin table{border-collapse:collapse}
                #haa-magazin td{border:1px solid #718094;padding:4px 10px;color:#f0f3f8}
            </style>
            <header>
                <div><h2 id="haa-magazin-titel">GalaxyMag</h2><button type="button" data-mag-schliessen>Schließen</button></div>
                <nav aria-label="Ausgaben durchblättern">
                    <button type="button" data-mag-aelter disabled>← Ältere Ausgabe</button>
                    <button type="button" data-mag-neuer disabled>Neuere Ausgabe →</button>
                    <button type="button" data-mag-neueste>Neueste Ausgabe</button>
                </nav>
                <div>
                    <label for="haa-magazin-jahr">Archivjahr</label>
                    <select id="haa-magazin-jahr" disabled></select>
                    <label for="haa-magazin-auswahl">Ausgabe</label>
                    <select id="haa-magazin-auswahl" disabled></select>
                </div>
                <form>
                    <label for="haa-magazin-datum">Zum Datum springen</label>
                    <input id="haa-magazin-datum" type="date" required>
                    <button type="submit">Ausgabe laden</button>
                </form>
                <div>
                    <button type="button" data-mag-import>Archiv importieren</button>
                    <input type="file" data-mag-dateien accept=".zip,.xml" multiple hidden>
                    <span data-mag-import-status role="status"></span>
                </div>
                <p data-mag-status role="status"></p>
            </header>
            <div data-mag-ausgabe tabindex="0" aria-label="Artikel der Ausgabe"></div>`;
        const status = dialog.querySelector('[data-mag-status]');
        const inhalt = dialog.querySelector('[data-mag-ausgabe]');
        const datum = dialog.querySelector('#haa-magazin-datum');
        const jahrwahl = dialog.querySelector('#haa-magazin-jahr');
        const auswahl = dialog.querySelector('#haa-magazin-auswahl');
        const aelter = dialog.querySelector('[data-mag-aelter]');
        const neuer = dialog.querySelector('[data-mag-neuer]');
        const archive = new Map();
        const archivDateien = new Map();
        const geteilteArchive = new Map();
        const geteilt = new Set();
        const lokal = new Set();
        let archivAufHasa = true;
        const speicher = oeffneHasaMagazinSpeicher().catch(() => null);
        const importKnopf = dialog.querySelector('[data-mag-import]');
        const importDateien = dialog.querySelector('[data-mag-dateien]');
        const importStatus = dialog.querySelector('[data-mag-import-status]');
        const lokalerStart = speicher.then(async db => {
            if (db) {
                const namen = await leseHasaMagazinSpeicher(db, store => store.getAllKeys());
                for (const name of namen) lokal.add(name);
                aktualisiereJahre();
            }
        }).catch(() => {});
        let indexArbeit;
        let direkt = [];
        let jahre = [];
        let ausgabe = null;
        let sichtbareAusgaben = [];
        let anfrage = 0;

        function ausgabetitel(datei) {
            const tag = hasaMagazinDatum(datei).split('-').reverse().join('.');
            return tag + ', ' + datei.slice(14, 16) + ':' + datei.slice(16, 18);
        }

        function aktualisiereJahre() {
            jahre = [...new Set([...archivDateien.keys(),
                ...[...direkt, ...geteilt, ...lokal].map(name => name.slice(6, 10))])].sort().reverse();
            jahrwahl.replaceChildren(...jahre.map(jahr => new Option(jahr, jahr)));
            if (ausgabe) jahrwahl.value = ausgabe.jahr;
            jahrwahl.disabled = !jahre.length;
        }

        function ladeIndex() {
            if (!indexArbeit) {
                indexArbeit = aktualisiereIndex().catch(fehler => {
                    indexArbeit = null;
                    throw fehler;
                });
            }
            return indexArbeit;
        }

        async function aktualisiereIndex() {
            const quellen = await Promise.allSettled([ladeHorizonIndex(), ladeGeteiltenIndex()]);
            aktualisiereJahre();
            if (!jahre.length && quellen.every(quelle => quelle.status === 'rejected')) throw quellen[0].reason;
            if (quellen.some(quelle => quelle.status === 'rejected')) indexArbeit = null;
        }

        async function ladeGeteilteDatei(datei, lesen) {
            if (archivAufHasa) {
                try {
                    return lesen(await holeHasaMagazinServerdatei(datei));
                } catch (_) {
                    archivAufHasa = false;
                }
            }
            return lesen(await holeHasaMagazinArchivkopie(datei));
        }

        async function ladeGeteiltenIndex() {
            const namen = await ladeGeteilteDatei('index.json', leseHasaMagazinArchivindex);
            for (const name of namen) geteilt.add(name);
        }

        async function ladeHorizonIndex() {
            const html = await ladeHasaMagazinDatei('index.php');
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const links = Array.from(doc.querySelectorAll('a[href]'), link => link.getAttribute('href'));
            direkt = [...new Set(links.filter(name => HASA_MAGAZIN_DATEI.test(name)))].sort().reverse();
            for (const link of links) {
                const match = link.match(/^archiv\/year_(\d{4})\.zip$/);
                if (match) archivDateien.set(match[1], link);
            }
        }

        async function ladeGeteilteAusgabe(datei) {
            const jahr = datei.slice(6, 10);
            if (!geteilteArchive.has(jahr)) {
                const arbeit = ladeGeteilteDatei('year_' + jahr + '.zip', leseHasaMagazinArchiv).catch(fehler => {
                    geteilteArchive.delete(jahr);
                    throw fehler;
                });
                geteilteArchive.set(jahr, arbeit);
            }
            const archiv = await geteilteArchive.get(jahr);
            if (!archiv.ausgaben.has(datei)) throw new Error('Die Ausgabe fehlt im gemeinsamen GalaxyMag-Archiv.');
            return entpackeHasaMagazinAusgabe(archiv, datei);
        }

        async function ladeArchiv(jahr) {
            if (!archivDateien.has(jahr)) return null;
            if (!archive.has(jahr)) {
                const arbeit = holeHasaMagazinBytes(archivDateien.get(jahr))
                    .then(leseHasaMagazinArchiv)
                    .catch(fehler => {
                        archive.delete(jahr);
                        throw fehler;
                    });
                archive.set(jahr, arbeit);
            }
            return archive.get(jahr);
        }

        async function katalog(jahr, archivNachladen = true) {
            const live = direkt.filter(datei => datei.slice(6, 10) === jahr);
            const gespeichert = [...lokal, ...geteilt].filter(datei => datei.slice(6, 10) === jahr);
            const archiv = archivNachladen ? await ladeArchiv(jahr).catch(fehler => {
                if (!live.length && !gespeichert.length) throw fehler;
                return null;
            }) : null;
            return [...new Set([...gespeichert, ...live, ...(archiv?.ausgaben.keys() || [])])].sort().reverse()
                .map(datei => ({ datei, jahr, archiv: live.includes(datei) ? null : archiv }));
        }

        async function nachbar(aktuell, richtung) {
            const richtungPasst = eintrag => richtung < 0 ? eintrag.datei < aktuell.datei : eintrag.datei > aktuell.datei;
            const beginn = jahre.indexOf(aktuell.jahr);
            for (let i = beginn; i >= 0 && i < jahre.length; i -= richtung) {
                const liste = await katalog(jahre[i]).catch(() => []);
                if (richtung > 0) liste.reverse();
                const treffer = liste.find(richtungPasst);
                if (treffer) return treffer;
            }
            return null;
        }

        async function artikelZu(eintrag) {
            const db = await speicher;
            if (db && lokal.has(eintrag.datei)) {
                const kopie = await leseHasaMagazinSpeicher(db, store => store.get(eintrag.datei)).catch(() => null);
                if (kopie) {
                    eintrag.lokal = true;
                    return leseHasaMagazinArtikel(kopie.xml);
                }
            }
            let xml = geteilt.has(eintrag.datei)
                ? await ladeGeteilteAusgabe(eintrag.datei).catch(() => null)
                : null;
            if (xml === null) {
                const archiv = eintrag.archiv || (archivDateien.has(eintrag.jahr) && !direkt.includes(eintrag.datei)
                    ? await ladeArchiv(eintrag.jahr).catch(() => null) : null);
                xml = archiv?.ausgaben.has(eintrag.datei)
                    ? await entpackeHasaMagazinAusgabe(archiv, eintrag.datei)
                    : await ladeHasaMagazinDatei(eintrag.datei);
            }
            const artikel = leseHasaMagazinArtikel(xml);
            if (db) {
                speichereHasaMagazinAusgaben(db, [{ datei: eintrag.datei, xml }])
                    .then(() => lokal.add(eintrag.datei)).catch(() => {});
            }
            return artikel;
        }

        async function anzeigen(ermittleAusgabe, letzteMitArtikeln = false, archivNachladen = true) {
            const auftrag = ++anfrage;
            status.textContent = 'Ausgabe wird geladen …';
            try {
                let eintrag = await ermittleAusgabe();
                if (auftrag !== anfrage) return;
                if (!eintrag) {
                    status.textContent = 'Keine weitere passende Ausgabe verfügbar.';
                    return;
                }
                let artikel = await artikelZu(eintrag);
                if (letzteMitArtikeln) {
                    while (!artikel.length && auftrag === anfrage) {
                        const kandidat = await nachbar(eintrag, -1);
                        if (!kandidat) break;
                        eintrag = kandidat;
                        artikel = await artikelZu(eintrag);
                    }
                }
                if (auftrag !== anfrage) return;
                ausgabe = eintrag;
                datum.value = hasaMagazinDatum(eintrag.datei);
                jahrwahl.value = eintrag.jahr;
                aelter.disabled = false;
                const neuesteBekannte = [...direkt, ...geteilt, ...lokal].sort().pop();
                neuer.disabled = Boolean(neuesteBekannte && eintrag.datei === neuesteBekannte
                    && eintrag.jahr === jahre[0] && !archivDateien.has(eintrag.jahr));
                status.textContent = 'Ausgabe vom ' + ausgabetitel(eintrag.datei) + ' · ' + (artikel.length || 'keine') + ' Artikel';
                if (eintrag.lokal) status.textContent += ' · gespeicherte Kopie';
                inhalt.replaceChildren(...artikel.map(zeigeHasaMagazinArtikel));
                inhalt.scrollTop = 0;
                if (!artikel.length && !letzteMitArtikeln) {
                    const taste = hasaMagazinElement('button', 'Letzte Ausgabe mit Artikeln');
                    taste.type = 'button';
                    taste.onclick = () => anzeigen(() => eintrag, true);
                    inhalt.append(taste);
                }
                if (!artikel.length && letzteMitArtikeln) status.textContent += ' · keine frühere Ausgabe mit Artikeln gefunden';
                // Die aktuelle Ausgabe bleibt lesbar, während die Auswahlliste des Jahres lädt.
                auswahl.disabled = true;
                const liste = await katalog(eintrag.jahr, archivNachladen && !eintrag.lokal)
                    .catch(() => katalog(eintrag.jahr, false));
                if (auftrag !== anfrage) return;
                if (!liste.some(item => item.datei === eintrag.datei)) liste.unshift(eintrag);
                sichtbareAusgaben = liste;
                auswahl.replaceChildren(...liste.map(item => new Option(ausgabetitel(item.datei), item.datei)));
                auswahl.value = eintrag.datei;
                auswahl.disabled = false;
            } catch (fehler) {
                if (auftrag === anfrage) status.textContent = fehler.name === 'TimeoutError'
                    ? 'GalaxyMag antwortet gerade zu langsam. Bitte erneut versuchen.'
                    : fehler.message;
            }
        }

        function neuesteAusgabe() {
            return anzeigen(async () => {
                await lokalerStart;
                await ladeIndex().catch(fehler => {
                    if (!lokal.size) throw fehler;
                });
                const datei = [...direkt, ...geteilt, ...lokal].sort().pop();
                if (!datei) throw new Error('Im GalaxyMag-Index wurde keine aktuelle Ausgabe gefunden.');
                return { datei, jahr: datei.slice(6, 10) };
            }, false, false);
        }

        importKnopf.onclick = () => importDateien.click();
        importDateien.onchange = async () => {
            const dateien = Array.from(importDateien.files);
            importDateien.value = '';
            if (!dateien.length) return;
            importKnopf.disabled = true;
            importStatus.textContent = 'Archiv wird geprüft und gespeichert …';
            let neu = 0;
            let letzteDatei;
            const fehler = [];
            const db = await speicher;
            if (db) {
                await lokalerStart;
                for (const datei of dateien) {
                    try {
                        const ausgaben = await leseHasaMagazinImport(datei);
                        neu += await speichereHasaMagazinAusgaben(db, ausgaben);
                        for (const ausgabe of ausgaben) {
                            lokal.add(ausgabe.datei);
                            if (!letzteDatei || letzteDatei < ausgabe.datei) letzteDatei = ausgabe.datei;
                        }
                    } catch (problem) {
                        fehler.push(datei.name + ' – ' + problem.message);
                    }
                }
            } else {
                fehler.push('Der Browserspeicher für GalaxyMag ist nicht verfügbar.');
            }
            aktualisiereJahre();
            importKnopf.disabled = false;
            const ergebnis = letzteDatei ? [neu ? neu + ' Ausgaben übernommen.' : 'Diese Ausgaben sind bereits gespeichert.'] : [];
            importStatus.textContent = [...ergebnis, ...fehler].join(' ');
            if (letzteDatei && dialog.open) {
                anzeigen(() => ({ datei: letzteDatei, jahr: letzteDatei.slice(6, 10) }));
            }
        };
        dialog.querySelector('[data-mag-schliessen]').onclick = () => dialog.close();
        dialog.querySelector('[data-mag-neueste]').onclick = neuesteAusgabe;
        aelter.onclick = () => anzeigen(() => nachbar(ausgabe, -1));
        neuer.onclick = () => anzeigen(() => nachbar(ausgabe, 1));
        jahrwahl.onchange = () => {
            const jahr = jahrwahl.value;
            anzeigen(async () => (await katalog(jahr, false))[0] || (await katalog(jahr))[0]);
        };
        auswahl.onchange = () => {
            const datei = auswahl.value;
            anzeigen(() => sichtbareAusgaben.find(item => item.datei === datei));
        };
        dialog.querySelector('form').onsubmit = event => {
            event.preventDefault();
            const tag = datum.value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(tag)) return;
            const jahr = tag.slice(0, 4);
            anzeigen(async () => {
                await lokalerStart;
                const gespeichert = Array.from(lokal).filter(datei => hasaMagazinDatum(datei) === tag).sort().pop();
                if (gespeichert) return { datei: gespeichert, jahr };
                if (!geteilt.size) await ladeIndex().catch(() => {});
                const gemeinsam = Array.from(geteilt).filter(datei => hasaMagazinDatum(datei) === tag).sort().pop();
                if (gemeinsam) return { datei: gemeinsam, jahr };
                const live = direkt.find(datei => hasaMagazinDatum(datei) === tag);
                if (live) return { datei: live, jahr };
                for (const paket of [jahr, String(Number(jahr) + 1)]) {
                    const liste = await katalog(paket).catch(() => []);
                    const eintrag = liste.find(item => hasaMagazinDatum(item.datei) === tag);
                    if (eintrag) return eintrag;
                }
                return { datei: 'index_' + tag.replaceAll('-', '') + '1900.xml', jahr };
            });
        };
        dialog.addEventListener('close', () => {
            anfrage++;
            dialog.remove();
        });
        document.body.append(dialog);
        dialog.showModal();
        neuesteAusgabe();
    }


    // ===== [HASA-35] GalaxyMag: Adressbuch-Auswertung =====
    async function hasaAddressMagazine(owner){
        const k='hasa_magazine_cursor_v1_r'+HASA_RUNDE+'_u'+owner,done=laden(k,{}),now=Date.now(),day=new Date().toISOString().slice(0,10);
        if(done.day===day)return;
        const boundary={8:'index_202610071900.xml'}[HASA_RUNDE];if(!boundary)return;
        const response=await fetch(HASA_MAGAZIN_URL + 'index.php',{credentials:'omit'});if(!response.ok)throw new Error('Galaxy Mag nicht erreichbar');
        const doc=new DOMParser().parseFromString(await response.text(),'text/html');
        const names=[...new Set([...doc.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(n=>/^index_\d{12}\.xml$/.test(n)))].sort();
        if(!names.length)throw new Error('Galaxy Mag: keine Ausgaben gefunden');let budget=3,pending=false;
        for(const name of names){
            if(done[name])continue;
            // XML has no round ID. Explicit current-round boundary, not filename year alone.
            if(name<boundary){done[name]=true;continue;}
            if(--budget<0){pending=true;break;}
            const r=await fetch(HASA_MAGAZIN_URL+name,{credentials:'omit'});if(!r.ok)throw new Error('Magazinausgabe nicht erreichbar');
            const bytes=await r.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(_){text=new TextDecoder('iso-8859-15').decode(bytes);}
            const xml=new DOMParser().parseFromString(text,'application/xml');
            const records=HasaAddress.magazine(xml,name,new Date().toISOString());
            for(let i=0;i<records.length;i+=100){const batch=records.slice(i,i+100),ack=await hasaAddressPost({action:'evidence',records:batch},owner);if(ack.stored!==batch.length)throw new Error('Magazin nicht vollständig gespeichert');}
            done[name]=true;speichern(k,done);
        }
        if(!pending)done.day=day;else HAA_ADDRESS_NEXT=now+60000;
        speichern(k,done);
    }
    function hasaAddressActive(){
        if(location.pathname.startsWith(HASA_CONFIG.STATISTIK_PFAD)){try{return Date.now()-Number(GM_getValue('hasa_address_active_until',0))<0;}catch(_){return false;}}
        return istHasaFuerSitzungAktiv();
    }
    function installiereHasaAdressbuch(){if(HAA_ADDRESS_TIMER)return;hasaAddressTick();HAA_ADDRESS_TIMER=setInterval(hasaAddressTick,15000);}
    // ADDRESS_AUTOMATION_END


    // ===== [HASA-36] Sitzungssteuerung und Start des Userscripts =====
    function istAscensionSeite() {
        if(document.querySelector('.AscAccCategory'))return true;
        const content=document.body?.textContent||'';
        return /Du kannst\s+[\d.,’']+\s+Ascend-Punkte ausgeben/.test(content)&&[...document.querySelectorAll('button,input,a')].some(e=>/^Account(?: komplett)? zurücksetzen$/.test(String(e.value||e.textContent||'').trim()));
    }

    function istHasaFuerSitzungAktiv() {
        try {
            return sessionStorage.getItem(HAA_SESSION_AKTIV_KEY) === '1';
        } catch (_) {
            return false;
        }
    }

    function setzeHasaSitzungAktiv(aktiv) {
        try {
            if (aktiv) sessionStorage.setItem(HAA_SESSION_AKTIV_KEY, '1');
            else sessionStorage.removeItem(HAA_SESSION_AKTIV_KEY);
        } catch (_) {
        }
    }

    function baueHasaBereitschaft() {
        if (!document.body) return;
        const box = grundBox();
        box.style.height = 'auto';
        box.style.minHeight = '0';
        box.style.background = '#252525';
        box.style.borderColor = '#777';
        box.style.overflowY = 'auto';
        box.innerHTML = ''
            + '<div style="font-weight:bold;font-size:16px;color:#bbb;">'
            + '○ HASA ' + esc(HASA_VERSION) + ' – Bereitschaft</div>'
            + '<div style="margin-top:10px;color:#888;">'
            + '<div style="padding:5px;border-bottom:1px solid #444;">⭐ Ascension – noch nicht aktiviert</div>'
            + '<div style="padding:5px;border-bottom:1px solid #444;">⏰ Bau- und Forschungsalarm – noch nicht aktiviert</div>'
            + '<div style="padding:5px;">🌌 Galaxiescanner – noch nicht aktiviert</div>'
            + '</div>'
            + '<button id="haa-hauptschalter-an" type="button" '
            + 'style="width:100%;margin-top:12px;padding:8px;font-weight:bold;cursor:pointer;">'
            + 'HASA aktivieren</button>'
            + '<button id="haa-galaxymag-start" type="button" style="width:100%;margin-top:8px;padding:8px;">GalaxyMag · neueste Ausgabe</button>';
        positioniereBox(box);
        const an = document.getElementById('haa-hauptschalter-an');
        if (an) an.onclick = aktiviereHasaFuerSitzung;
        document.getElementById('haa-galaxymag-start').onclick = oeffneHasaMagazin;
    }

    function stoppeHasaLaufendeArbeit() {
        stoppeHasaHintergrundarbeit();
        if(HAA_ADDRESS_TIMER){clearInterval(HAA_ADDRESS_TIMER);HAA_ADDRESS_TIMER=null;}
        GM_setValue('hasa_address_active_until',0);
        stoppeHasaLiveDaten();
        stoppeHasaEreignisScanner();
        if (HAA_SEITENSCAN_TIMER) {
            clearTimeout(HAA_SEITENSCAN_TIMER);
            HAA_SEITENSCAN_TIMER = null;
        }
        if (HAA_PRDR_BEOBACHTER) {
            HAA_PRDR_BEOBACHTER.disconnect();
            HAA_PRDR_BEOBACHTER = null;
        }
        if (HAA_PRDR_SCAN_TIMER) {
            clearInterval(HAA_PRDR_SCAN_TIMER);
            HAA_PRDR_SCAN_TIMER = null;
        }
        if (HAA_PRDR_SCAN_GEPLANT) {
            clearTimeout(HAA_PRDR_SCAN_GEPLANT);
            HAA_PRDR_SCAN_GEPLANT = null;
        }
        if (HAA_GALASCAN_TIMER) {
            clearInterval(HAA_GALASCAN_TIMER);
            HAA_GALASCAN_TIMER = null;
        }
        if (HAA_AUTH_TIMER) {
            clearInterval(HAA_AUTH_TIMER);
            HAA_AUTH_TIMER = null;
        }
        [
            'HAA_BAUALARM_TIMER',
            'HAA_BAUALARM_ANZEIGE_TIMER',
            'HAA_FORSCHUNGSALARM_TIMER',
            'HAA_FORSCHUNGSANZEIGE_TIMER',
            'HAA_AUDIO_KEEPALIVE_TIMER',
            'HAA_ALARM_BANNER_TIMER',
            'HAA_PLANLISTEN_TIMER',
            'HAA_PLANSTATUS_TIMER'
        ].forEach(function (name) {
            const wert = ({
                HAA_BAUALARM_TIMER,
                HAA_BAUALARM_ANZEIGE_TIMER,
                HAA_FORSCHUNGSALARM_TIMER,
                HAA_FORSCHUNGSANZEIGE_TIMER,
                HAA_AUDIO_KEEPALIVE_TIMER,
                HAA_ALARM_BANNER_TIMER,
                HAA_PLANLISTEN_TIMER,
                HAA_PLANSTATUS_TIMER
            })[name];
            if (wert) clearInterval(wert);
        });
        HAA_BAUALARM_TIMER = null;
        HAA_BAUALARM_ANZEIGE_TIMER = null;
        HAA_FORSCHUNGSALARM_TIMER = null;
        HAA_FORSCHUNGSANZEIGE_TIMER = null;
        HAA_AUDIO_KEEPALIVE_TIMER = null;
        HAA_ALARM_BANNER_TIMER = null;
        HAA_PLANLISTEN_TIMER = null;
        HAA_PLANSTATUS_TIMER = null;
        galascannerWarteschlange.length = 0;
    }

    function deaktiviereHasaFuerSitzung() {
        beendeHasaFensterInteraktion();
        setzeHasaSitzungAktiv(false);
        stoppeHasaLaufendeArbeit();
        HAA_PRDR_SYSTEME.clear();
        HAA_EXDR_SICHTUNG = null;
        HAA_EXDR_REGISTER_BENUTZER = null;
        HAA_EXDR_LISTENANSICHT = null;
        HAA_EXDR_INDEXSTAND = null;
        HAA_EXDR_ARCHIV_ANFRAGEN.clear();
        document.querySelectorAll('.haa-exdr-lampe, .haa-exdr-archiv, .haa-exdr-wiederflug').forEach(element => element.remove());
        document.getElementById('haa-prdr-symbole-stil')?.remove();
        HAA_START_GELAUFEN = false;
        baueHasaBereitschaft();
    }

    async function aktiviereHasaFuerSitzung() {
        if (HAA_START_GELAUFEN) return;
        setzeHasaSitzungAktiv(true);
        HAA_START_GELAUFEN = true;
        await initialisiereHasaIndexedDb();
        await aktualisiereHasaServerAnmeldung(true);
        migriereAlteForschungsUeberwachung();
        installiereAutomatischenSeitenscan();
        installierePrdrSofortwaechter();
        installiereHasaEreignisScanner();
        installiereHasaLiveDaten();
        installiereAutomatischenGalaxiescan();
        installiereHasaAdressbuch();
        installiereHasaAnmeldungspruefung();
        installiereAudioFreigabe();


        baueBox();
    }

    function starteSicher() {
        if (!document.body) {
            setTimeout(starteSicher, 250);
            return;
        }
        if (istHasaFuerSitzungAktiv()) {
            aktiviereHasaFuerSitzung();
        } else {
            baueHasaBereitschaft();
        }
    }

    if(location.pathname.startsWith(HASA_CONFIG.STATISTIK_PFAD)){
        // Passive statistics reader only. Never inserts the full game overlay here.
        setTimeout(installiereHasaAdressbuch,1000);
        installiereHasaFlottenstatistik();
        return;
    }
    window.addEventListener('message', empfangeHasaFlottenstatistik);
    window.addEventListener('resize', halteHasaFensterSichtbar);
    window.addEventListener('load', starteSicher);
    setTimeout(starteSicher, 800);
})();
