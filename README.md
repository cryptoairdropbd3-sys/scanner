# FLASH AI Scanner

## $0 mode
The browser scanner reads public Binance USDⓈ-M market data and calculates its indicators locally. It does not need an OpenAI key, exchange API key, wallet connection, or subscription. The optional OpenAI explanation endpoint stays disabled until a server-side key is configured and API billing is available.

## Run locally
1. Install Node.js 20 or newer.
2. Extract this folder.
3. In this folder run: `npm install`
4. Run: `npm start`
5. Open `http://localhost:3000` in your browser.

Internet access is required for Binance public market data.

## Optional OpenAI configuration
1. Create an API key at https://platform.openai.com/api-keys and configure API billing/limits in your OpenAI Platform account.
2. Copy `.env.example` to `.env`.
3. Put the key only in `.env` as `OPENAI_API_KEY=...`.
4. Restart the server.
5. Click **Ask OpenAI (optional)** in the dashboard.

OpenAI API usage is separately billed; ChatGPT Free does not include API credits. Leave the key blank for strict $0 operation.

## Security
- Never place the API key in HTML, browser JavaScript, a screenshot, or a public repository.
- Do not commit `.env`; `.gitignore` excludes it.
- The server validates accepted symbols and numeric inputs, limits AI requests to 5/minute per IP, caps JSON request size, and returns generic errors rather than provider secrets.
- For public deployment, use HTTPS, a private environment-variable manager, authentication, stricter per-user quotas, and provider-side spending limits. Do not expose this unauthenticated demo endpoint to the public internet.
- No exchange trading, deposits, or order execution is implemented.

## Important limitations
The scanner is an educational prototype. EMA/RSI/volume/range logic is heuristic. The displayed confidence is not a statistically calibrated probability. FVG and structure labels are approximations, not proof of institutional order flow. Backtest and paper-trade before relying on signals.

## Phone-only Render deployment
Upload the ZIP archive itself to a **private** GitHub repository. In Render, create a Web Service connected to that repo. Use:
- Build command: `unzip -o FLASH_AI_SCANNER_OpenAI_Setup.zip && cd flash_ai_scanner_project && npm install`
- Start command: `cd flash_ai_scanner_project && npm start`

If the archive has a different uploaded filename in GitHub, use that exact filename in the build command.

In Render > your service > Environment, add:
- `OPENAI_API_KEY` = your NEW key (only if you have enabled API billing)
- `OPENAI_MODEL` = `gpt-4.1-mini`
- `DASHBOARD_PASSWORD` = a long, unique password you create
- `SESSION_SECRET` = a separate long random secret
- `NODE_ENV` = `production`

Do not put any of these values in GitHub. The AI endpoint requires a server-side dashboard password and a session cookie. The dashboard's market scanner works without an OpenAI key. OpenAI API usage is separately billed.
