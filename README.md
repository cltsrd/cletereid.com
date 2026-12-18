# cletereid.com

Source for https://cletereid.com

A custom site with no framework and no build step.

## Stack
- HTML, CSS and JavaScript
- PHP for the contact form (`contact.php`), print checkout through Stripe (`checkout.php`) and print pages (`prints/photo.php`)

## Structure
- One folder per section: `web/`, `video/`, `photography/`, `prints/` and `graphic-design/`
- Shared styles in `styles.css` and shared scripts in `script.js`
- Images in `images/`
- SEO and platform files (`sitemap.xml`, `robots.txt`, `site.webmanifest`, icons)
- Apache config in `.htaccess`
- `_external/` holds logos, source files and originals used outside the site. It's ignored by git and never goes live.

## Local use
Run `php -S localhost:8080` in this folder and open http://localhost:8080. Opening the files directly won't run the contact form or checkout.

## Deployment
Pushing to `main` deploys to the host. Bump the `?v=` number on `styles.css` and `script.js` in every page after changing them.

## License
All rights reserved.
