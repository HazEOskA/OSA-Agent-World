# OSA Agent World: Market Replay P0

Dane wejściowe: publiczne, zamknięte jednominutowe świece BTC/EUR Kraken Spot. Rozliczenie: wyłącznie symulacja lokalna. Żadna funkcja nie posiada kluczy, portfela, uprawnień giełdowych, zewnętrznych skutków ani integracji z KAI.

- Market Zone → BTC/EUR · Market Replay. Bezpośrednio: /market-replay/index.html.
- Bieżące dane nie są wymagane. W zestawie jest datowana migawka; surowa odpowiedź Kraken ma SHA-256 umieszczony w pliku snapshot.json. To dowód integralności utrwalonych bajtów, nie podpis giełdy.
- Świeży odczyt tylko na żądanie: node scripts/capture-market-replay.mjs (środowisko, które ma dostęp do publicznego API; uruchomienie zastępuje lokalną migawkę). Alternatywnie skrypt przyjmuje plik odpowiedzi i dokładny czas jego pobrania ISO.
- Testy: node --test scripts/market-replay.test.mjs.
- Eksport offline: node scripts/export-market-replay.mjs OSA-Market-Replay.html.
- Pełny wynik można pobrać z interfejsu jako JSON. Porównanie dotyczy dwóch stałych reguł referencyjnych, nie dwóch modeli LLM.
- Decyzja korzysta tylko z zamkniętej świecy; realizacja przy następnym otwarciu z umownymi kosztami. Luka zatrzymuje przebieg. Cena z OHLC nie dowodzi wykonalności ani płynności rzeczywistego zlecenia. Otwarta pozycja jest wyceniana na końcu, nie sprzedawana automatycznie.
- Próbka nie jest badaniem opłacalności. Bez zmian w osobnych mechanizmach Uniswap/testnet, zabezpieczeniach i wdrożeniach.
