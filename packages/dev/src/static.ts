import { BasePlugin } from '@midwayjs/command-core';
import { existsSync, readdirSync, statSync, readFileSync } from 'fs';
import { join } from 'path';
import { getIp, time } from './utils';
const koa = require('koa');
const koaStatic = require('koa-static');
const https = require('https');
const http = require('http');
const bodyParser = require('koa-bodyparser');
const httpProxy = require('http-proxy');

function staticProxy(configPath: string) {
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!Array.isArray(config?.proxies)) {
    throw new Error('Expected a proxies array in ' + configPath);
  }
  const pathPattern = /^\/(?:[^*?#]*\/)?\*$/;
  const rules = config.proxies.map((rule, index) => {
    const { prefix, to } = rule || {};
    if (typeof prefix !== 'string' || !pathPattern.test(prefix)) {
      throw new Error(`Invalid proxies[${index}].prefix: expected a path like /api/*`);
    }
    const invalidTarget = `Invalid proxies[${index}].to: expected a URL like https://host/path/*`;
    let target: URL;
    try {
      target = new URL(to);
    } catch {
      throw new Error(invalidTarget);
    }
    if (typeof to !== 'string' || !['http:', 'https:'].includes(target.protocol) || !pathPattern.test(target.pathname) ||
        target.username || target.password || target.search || target.hash) {
      throw new Error(invalidTarget);
    }
    return {
      prefix: prefix.slice(0, -1),
      path: target.pathname.slice(0, -1),
      target: target.origin,
    };
  });
  const proxy = httpProxy.createProxyServer({ changeOrigin: true });
  return (ctx, next) => {
    const rule = rules.find(rule => ctx.path.startsWith(rule.prefix));
    if (!rule) {
      return next();
    }
    console.log(`- [${ctx.method} - ${time()}] ${ctx.url}`);
    ctx.respond = false;
    ctx.req.url = rule.path + ctx.url.slice(rule.prefix.length);
    proxy.web(ctx.req, ctx.res, { target: rule.target }, () => {
      if (ctx.res.headersSent) {
        ctx.res.destroy();
        return;
      }
      ctx.res.writeHead(502);
      ctx.res.end('Bad Gateway');
    });
  };
}

export class StaticServerPlugin extends BasePlugin {
  commands = {
    static: {
      usage: 'dev static',
      lifecycleEvents: [ 'do' ],
      passingCommand: true,
    },
  };

  hooks = {
    'static:do': this.hanldeLocalServer.bind(this),
  };

  createApp() {
    const baseDir = this.options.dir || process.cwd();
    const verbose = this.options.v || this.options.verbose;

    const app = new koa();
    // Forward the original stream before verbose logging can consume the body.
    if (this.options.config) {
      app.use(staticProxy(this.options.config));
    }
    if (verbose) {
      app.use(bodyParser());
    }
    app.use((ctx, next) => {
      ctx.set('Access-Control-Allow-Origin', '*');
      ctx.set('Access-Control-Allow-Headers', ctx.request.headers['access-control-request-headers'] || 'Content-Type');
      if (ctx.request.method.toLowerCase() === 'options') {
        ctx.body = 'success';
        return;
      }
      const path = ctx.request.url;
      console.log(`- [${ctx.request.method} - ${time()}] ${path}`);
      if (this.options.v || this.options.verbose) {
        console.log('  request headers: ', ctx.request.headers);
        console.log('  request query: ', ctx.request.query);
        console.log('  request body: ', JSON.stringify(ctx.request.body));
      }
      return next();
    });
    app.use(koaStatic(baseDir));
    app.use((ctx, next) => {
      const path = ctx.request.url;
      const absolutePath = join(baseDir, '.' + path);
      if (!absolutePath.endsWith(path)) {
        ctx.body = 'forbidden path';
        return;
      }
      const exists = existsSync(absolutePath);
      if (exists) {
        const statInfo = statSync(absolutePath);
        if (statInfo.isDirectory()) {
          const dirList = readdirSync(absolutePath);
          ctx.type = 'html';
          ctx.body = [
            '<h2>404</h2>',
            '<hr />',
            ...dirList.map(file => {
              const filePath = join(path, file)
              return `<a href="${filePath}">${  filePath }</a>`
            })
          ].join('<br />');
          return;
        }
      } else if (this.options.spa) {
        const homePage = join(baseDir, 'index.html');
        if (existsSync(homePage)) {
          ctx.type = 'html';
          ctx.body = readFileSync(homePage);
          return;
        }
        ctx.status = 404;
        ctx.body = 'Index page not found';
        return;
      }
      return next();
    });

    return app;
  }

  async hanldeLocalServer() {
    const port = this.options.port || 12777;
    const ssl = this.options.ssl || false;
    const sslCert = this.options['ssl-cert'] || join(__dirname, '../static/default-cert.pem');
    const sslKey = this.options['ssl-key'] || join(__dirname, '../static/default-key.pem');
    const app = this.createApp();
    if (ssl) {
      const options = {
        key: readFileSync(sslKey),
        cert: readFileSync(sslCert)
      };
      https.createServer(options, app.callback()).listen(port);
      console.log(`[dev static server] started at https://127.0.0.1:${port}`);
      console.log(`[dev static server] started at https://${getIp()}:${port}`);
    } else {
      http.createServer(app.callback()).listen(port);
      console.log(`[dev static server] started at http://127.0.0.1:${port}`);
      console.log(`[dev static server] started at http://${getIp()}:${port}`);
    }

    return new Promise(resolve => {});
  }
}
