# Greenlight

Greenlight runs a video production made by a team of AI agents, with one person who owns the vision.

**Nothing moves on before somebody said yes.** That is what the name means, and what most of the tool does.

It is for somebody who has a film in their head, a coding agent on their computer (Claude Code, Codex or any other that can run commands and start further agents), and more ideas than hands. It does not make pictures. Your agents do that, with whatever renderer, model or camera you use. Greenlight gives them what a studio has:

- **departments** with their own craft: camera, light, sound, motion and ten more, each with a short handbook, checks and an exam
- **a room for each piece,** in which all departments talk and everybody hears everything
- **gates:** lists of questions that are answered in writing, and that can say no
- **strangers:** fresh agents who are told nothing and say what they see, before you have to
- **a memory:** what you loved, what you refused, in your own words, handed to every new maker
- **a screening room:** a site on your own computer where you watch, draw on the picture, and answer

Everything is a plain text file in your own folder. There is no account and no database, and Greenlight itself sends nothing anywhere. Only the page "Director" of the site, if you use it, starts Claude Code on your computer, and that talks to Claude.

## Install

Node 24 or newer. ffmpeg, for everything that opens a film. Then, in a clone of this repository:

```
npm install -g .
greenlight help
```

npm lays only a link to the clone, so keep the folder where it is. `git pull` in it brings the newest version.

The site needs pnpm, too:

```
cd site
pnpm install
pnpm build
```

## The first ten minutes

```
greenlight init my-film --name "My film"
cd my-film
```

1. **Tell your agent who it is.** Copy the lines of `director-agent.md` into the instructions your agent reads (`CLAUDE.md`, `AGENTS.md`). It is the director from now on.
2. **Say what the film is.** `studio/vision/the-work.md` asks seven questions. Answer them with the director, in your words. Nobody can begin before that is done.
3. **Lay down the first piece:** `greenlight new piece opening/fog "Fog, a lamp, and the sound of water leaving."`
4. **`greenlight clock`** says what is missing next. The director runs it once an hour from here on.
5. **Open the site:** `GREENLIGHT_PRODUCTION=path/to/my-film pnpm start` in `site/`. Work appears there when it is ready for you.

**Or let the site hold the director.** Its page "Director" is one lasting talk with the director of the film, with no other program open. It needs [Claude Code](https://code.claude.com/docs/en/overview) on the same computer. Each person uses their own Claude login or API key, the one their Claude Code has; Greenlight never asks for it, keeps it or offers one: see [what the Agent SDK says about it](https://code.claude.com/docs/en/agent-sdk/overview).

**Somebody gave you a kit?** That is a folder with parts for film making: renderers, sound makers, camera tools, guides. `greenlight take-in KIT --look` says what would come into your production, and without `--look` it comes. Nothing of yours is written over. A kit is code and advice from somebody else, so take one only from people you trust. [How to make one](docs/formats/kits.md).

What happens then is told in [the life of a piece](docs/arrangement/the-life-of-a-piece.md).

## Open it from outside, behind a Cloudflare tunnel

The site opens only on the computer it runs on. To reach it from your phone or let somebody else in, put a [Cloudflare tunnel](https://developers.cloudflare.com/cloudflare-one/) before it, with a login (Cloudflare Access). You need a domain on Cloudflare and `cloudflared` on this computer. Below, `film.example.com` stands for your address.

**Who comes through this login can talk to the director, and the director runs programs on your computer.** Let in only people you would give your keyboard to.

1. **The login first.** Without it the address would be open to everybody for a while. In the Zero Trust dashboard: Access controls > Applications > Create new application > Self-hosted and private. Add the public hostname `film.example.com` and a policy that allows only the email addresses you name.
2. **Tell Greenlight about it.** Open the application again: under Additional settings stands its Application Audience (AUD) tag. Write a file outside of any repository, for example `~/greenlight-login.json`:

   ```json
   {"host": "film.example.com", "team": "my-team", "aud": "the AUD tag"}
   ```

   `team` is the part before `.cloudflareaccess.com` in the address of your login page.
3. **Make the tunnel:**

   ```
   cloudflared tunnel login
   cloudflared tunnel create film
   cloudflared tunnel route dns film film.example.com
   ```

   `create` prints the tunnel's ID and where its credentials file lies. Both go into `~/.cloudflared/config.yml`:

   ```yaml
   tunnel: TUNNEL-ID
   credentials-file: /home/me/.cloudflared/TUNNEL-ID.json
   ingress:
     - hostname: film.example.com
       service: http://127.0.0.1:8791
     - service: http_status:404
   ```

   Don't set `httpHostHeader`: the site has to see its public name.
4. **Start both,** each in its own terminal:

   ```
   cd site
   GREENLIGHT_PRODUCTION=path/to/my-film GREENLIGHT_OUTSIDE=~/greenlight-login.json pnpm start
   ```
   ```
   cloudflared tunnel run film
   ```

   The site prints both of its addresses. On this computer it still opens without a login, at http://127.0.0.1:8791.

The site checks the login's token itself on every request from outside, so a tunnel without the login gets nothing but a refusal. For the same reason a quick tunnel (`trycloudflare.com`) does not work. Point the tunnel at `pnpm start`, never at the dev server. A password in place of the login, and all other settings: [the site's own page](site/README.md).

## Work on Greenlight itself

**The site.** The dev server shows each change as you save it. Try it on a copy of the small invented production, because the site writes into what it shows:

```
cd site
pnpm install
cp -r test/invented ../../try-film
GREENLIGHT_PRODUCTION=../../try-film pnpm dev
```

It opens at http://127.0.0.1:8791 and needs no build. `GREENLIGHT_PORT=8792` gives it another port, so that it can stand beside a site that runs with `pnpm start`, also on the same production. A change in `src/` shows at once; a change in `server/` or `shared/` starts the server anew. The director's own program moves over only when nothing is in hand.

**The command.** After `npm install -g .` in the clone `greenlight` runs from the files you edit, without a build. `node command/main.ts` is the same command. [command/README.md](command/README.md) says how one is written.

**The tests:**

```
cd site
pnpm test
pnpm build
```

In PowerShell a setting goes before the command: `$env:GREENLIGHT_PRODUCTION = 'path/to/my-film'; pnpm dev`.

How the code is built: [the architecture](docs/architecture.md). How the site is built, and how to run it from a tested copy while you change it: [the site's own page](site/README.md).

## Where things are

- `docs/arrangement/`: how the work is arranged, one page for each part of it
- `docs/formats/`: every kind of page the command and the site share
- `docs/greenlight-json.md`: the settings of a production, and how to use Greenlight in one that exists already
- `docs/architecture.md`: how the code is built
- `craft/`: the shared departments. Worth reading even if you never run the command.

## How young it is

It grew out of one real production and was then rebuilt so that others can use it. The command and its tests are new. The file formats may still change, and then your pages have to change with them. The craft is what one crew learned, so parts of it will be wrong for your film: your own pages come after the shared ones, and may say otherwise.

It uses many tokens if you let it. `greenlight pace` watches that, but it can only warn.

## How to help

The most useful thing you can send is a page of craft that your film taught you. [CONTRIBUTING.md](CONTRIBUTING.md) says how.

## Licence

MIT. See [LICENSE](LICENSE).
