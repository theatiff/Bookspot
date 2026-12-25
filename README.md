

# Bookspot
Your personal online library to store and read PDF books anywhere.

##
![Bookspot home page](screenshots/screenshot.png)
##

## About
Bookspot keeps your PDF books on one shelf, so you can read them in your browser on a phone, tablet or laptop.
 
## Features
1. Password-protected library.
2. Upload PDF books with title, author, category and year.
3. Search by title or author, filter by category, sort, and show favourites.
4. Grid view and list view.
5. "Continue reading" button and progress bars.
6. Reader with zoom, full screen, page slider, swipe to turn pages and night pages.
7. Light and dark mode.
 
## Built with
HTML, CSS, TypeScript, PDF.js, Cloudflare Pages and Cloudflare R2.
 
## Run on your computer (needs Node.js)
1. `npm install`
2. Create a file named `.dev.vars` containing: `OWNER_PASSWORD=choose-a-long-password`
3. `npm run dev` and open the address it shows.
 
## Put it online
1. In Cloudflare, open R2 and create a bucket named `bookspot-books`.
2. Push this folder to GitHub.
3. In Cloudflare, create a Pages project from that repository. Build command: `npm run build`. Output folder: `public`.
4. In the project settings, add a secret named `OWNER_PASSWORD` (long and hard to guess), then redeploy.
 
The R2 connection is set in `wrangler.toml`.
 
## License
 
This project is licensed under the Apache License 2.0. You are free to use, modify, and distribute this project according to the license terms.
 
See the [LICENSE](LICENSE) and [NOTICE](NOTICE) files for details.
 
## Author
 
**Atif Khan**
Specialization in Artificial Intelligence and Machine Learning
 
## Find Me Online
For questions, suggestions, or feedback, feel free to connect with me.
 
* **Portfolio:** [Webspace](https://theatif.pages.dev/)
* **GitHub:** [Atif Khan](https://github.com/theatiff/)
## Disclaimer
 
This website is created for entertainment and educational purposes. All trademarks, and third-party assets belong to their respective owners.
 
&copy; 2026 Atif Khan.

