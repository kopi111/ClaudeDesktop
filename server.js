const http   = require('http');
const fs     = require('fs');
const path   = require('path');
const { spawn } = require('child_process');

const PORT      = process.env.PORT || 4000;
const HTML_FILE = path.join(__dirname, 'claude-chat.html');
const LOG_FILE  = path.join(__dirname, 'server.log');

function log(level, message, extra = '') {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] [${level}] ${message}${extra ? ' | ' + extra : ''}\n`;
    process.stdout.write(line);
    fs.appendFileSync(LOG_FILE, line);
}

function formatHistory(messages) {
    return messages.slice(0, -1)
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');
}

function buildSystemPrompt(messages, agentPrompt) {
    const sections = [];

    if (agentPrompt) {
        sections.push(agentPrompt);
    }

    // Prior turns become system context so Claude treats this as an ongoing conversation
    if (messages.length > 1) {
        sections.push(`You are in an ongoing conversation. Here are the previous messages:\n\n${formatHistory(messages)}\n\nContinue naturally as the assistant.`);
    }

    return sections.join('\n\n');
}

function buildArgs(messages, agentPrompt) {
    const args = ['--print', '--output-format', 'text'];
    const systemPrompt = buildSystemPrompt(messages, agentPrompt);

    if (systemPrompt) {
        args.push('--append-system-prompt', systemPrompt);
    }

    return args;
}

const server = require('http').createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    log('INFO', `${req.method} ${req.url}`);

    if (req.method === 'GET' && req.url === '/') {
        serveHtml(res);
        return;
    }

    if (req.method === 'POST' && req.url === '/api/chat') {
        handleChat(req, res);
        return;
    }

    log('WARN', `404 ${req.method} ${req.url}`);
    res.writeHead(404); res.end('Not found');
});

function serveHtml(res) {
    fs.readFile(HTML_FILE, 'utf8', (err, html) => {
        if (err) { res.writeHead(500); res.end('Cannot read claude-chat.html'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    });
}

function handleChat(req, res) {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
        let messages;
        let system;
        try {
            ({ messages, system } = JSON.parse(body));
        } catch {
            log('ERROR', 'Invalid JSON body');
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: { message: 'Invalid JSON' } }));
            return;
        }

        const args = buildArgs(messages, system);
        const lastMessage = messages[messages.length - 1].content;
        log('INFO', 'Sending to claude CLI', `messages=${messages.length}`);

        // Pass the latest user message via stdin to avoid shell argument limits
        const claude = spawn('claude', args, { timeout: 60000 });

        let stdout = '';
        let stderr = '';
        claude.stdout.on('data', chunk => { stdout += chunk; });
        claude.stderr.on('data', chunk => { stderr += chunk; });

        claude.stdin.write(lastMessage);
        claude.stdin.end();

        claude.on('close', code => {
            if (code !== 0) {
                log('ERROR', 'claude CLI failed', stderr || `exit ${code}`);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: { message: stderr || 'claude CLI failed' } }));
                return;
            }
            const reply = stdout.trim();
            log('INFO', 'claude CLI responded', `chars=${reply.length}`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ content: [{ type: 'text', text: reply }] }));
        });

        claude.on('error', err => {
            log('ERROR', 'Failed to spawn claude', err.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: { message: err.message } }));
        });
    });
}

server.listen(PORT, () => {
    log('INFO', `Server started at http://localhost:${PORT}`);
    log('INFO', 'Using claude CLI — no API key needed');
    log('INFO', `Log file: ${LOG_FILE}`);
});
