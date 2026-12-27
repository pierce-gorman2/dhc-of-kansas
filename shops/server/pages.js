// The page shells. They hold no shop data; the browser asks for that separately.
const shell = (title, main, { nav = '', script = '', attrs = '' } = {}) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <title>${title} | DHC Kansas</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Cormorant+Garamond:wght@500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css" />
  <link rel="stylesheet" href="/shops/app.css" />
</head>
<body class="shops"${attrs}>
  <header class="site-header">
    <div class="container nav">
      <a href="/index.html" class="brand brand-stack" aria-label="DHC of Kansas home"><span class="brand-title">DHC of Kansas</span></a>
      ${nav}
    </div>
  </header>
  <main class="shops-main">
    <div class="container" id="app">${main}</div>
  </main>
  ${script}
</body>
</html>`;

export const appPage = (role) => shell('Mystery Shops', '<p class="quiet">Loading…</p>', {
  nav: `<nav class="nav-links" aria-label="Mystery shops">
        <a href="/shops">Scoreboard</a>${role === 'admin' ? `
        <a href="/shops/new">Add a shop</a>
        <a href="/shops/settings">Settings</a>` : ''}
        <button type="button" id="logout">Log out</button>
      </nav>`,
  attrs: ` data-role="${role}"`,
  script: '<script type="module" src="/shops/app.js"></script>',
});

export const loginPage = (params) => shell('Team Login', params ? `
      <form class="panel login" id="login" data-params='${JSON.stringify(params)}'>
        <h1>Team login</h1>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required />
        <p class="error" role="alert" id="login-error" hidden></p>
        <button class="btn" type="submit">Log in</button>
      </form>` : `
      <div class="panel login"><h1>Team login</h1><p>The passwords have not been set up yet.</p></div>`,
{ script: params ? '<script type="module" src="/shops/login.js"></script>' : '' });

export const messagePage = (message) => shell('Mystery Shops', `
      <div class="panel login"><h1>${message === 'Not found.' ? 'Page not found' : 'Sorry'}</h1><p>${message === 'Not found.' ? 'That page does not exist, or it has not been published.' : message}</p><a class="btn" href="/shops">Go to the scoreboard</a></div>`);
