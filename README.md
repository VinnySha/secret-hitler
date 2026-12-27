# Cryptic Cuzzy

## About

Hi, I'm Vinny, and I'm one of the six cuzzys! After a winter break trip filled with lots of secret hitler and the card game fish, the cuzzies wanted to keep playing secret hitler even when apart, so I used claude on top of supabase's db and vercel's free deployment to get an online version working for us! hopefully you can use it too! enjoy!

## Tech stack

- **Next.js and React**, written in TypeScript
- **Supabase** for storing rooms and live updates between players
- **Vercel** for hosting, at [cc.vinnysharma.dev](https://cc.vinnysharma.dev)
- **Vitest** for testing the game rules

## Pages

- **Home** (`/`): enter your name, then create a room or join one with a code.
- **Room** (`/g/CODE`): the lobby while players join, then the game table until someone wins.
- **Dev seats** (`/dev/seats`): every seat side by side for testing. Only available when running locally.

## Credit

The rules follow [Secret Hitler](https://www.secrethitler.com) by Goat, Wolf, & Cabbage, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). This is a non-commercial fan adaptation, shared under the same licence. See [LICENSE.md](LICENSE.md).

made with love by and for the cuzzies <3
