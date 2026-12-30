# alvinteh.me

v2 of my personal website, hosted at [https://alvinteh.me](https://alvinteh.me).

## Prerequisites

* [Node.js 26.15.1 LTS](https://nodejs.org/en/blog/release/v26.15.1). Use the version in `.nvmrc` for local development and build environments.
* [Google Maps](https://developers.google.com/maps) API Key and Map ID (see [guide](https://developers.google.com/maps/get-started) on obtaining it)
* Paid [Font Awesome](https://fontawesome.com/) plan. The Pro version suffices.
* (Optional) [Google Analytics](https://analytics.google.com) Measurement ID (see [guide](https://support.google.com/analytics/answer/9304153) on obtaining it)
 
## Get Started

1. Clone this repository.
2. This project uses [Pro icons from Font Awesome](https://fontawesome.com/plans). Follow the steps in the Font Awesome documentation to configure your npm profile to connect to the private repository.
3. Install the node dependencies by running `npm install`.
4. Create a `.env` file in the project root folder, and add the following configuration line:
  
  ```
  VITE_GOOGLE_MAPS_API_KEY = XXX
  VITE_GOOGLE_MAPS_MAP_ID = YYY
  VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID = ZZZ
  ```

  Replace XXX and YYY with your Google Maps API key and Map ID respectively. Replace ZZZ with your Google Analytics Measurement ID.

5. Run `npm run dev` to run the website locally for development/testing.
6. Run `npm run build` to build the website for production, followed by `npm run preview` to test the aforementioned build locally.

## CI/CD

This project includes a [GitHub Actions workflow](.github/workflows/ci.yml) which runs lint, a production build, and Playwright smoke tests on pushes to `main`. The tested build is saved on GitHub for seven days.

- **Deploy.** When you're ready to publish, open the latest run on `main` whose CI job passed and choose **Review deployments → Approve and deploy**. GitHub publishes the tested build to S3, refreshes the CloudFront cache, and verifies the live site.
- **Roll back.** Revert the bad commit on `main`, wait for CI to pass, and approve the new deployment.

### GitHub configuration

Enable **Required reviewers** under **Settings → Environments → production** and add the appropriate GitHub users. In addition, restrict production deployments to the `main` branch by setting "Deployment branches and tags" to "Selected branches and tags" and adding `main`.

| Where | Settings |
| --- | --- |
| Repository **Actions variables** | `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID`, and optionally `VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID` |
| Repository **Actions secrets** | `FONTAWESOME_PACKAGE_TOKEN` |
| **production** environment variables | `AWS_REGION`, `AWS_DEPLOY_ROLE_ARN`, `S3_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`, `SITE_URL`, and `S3_PREFIX` if the site is served from a bucket prefix |

The deployment job uses [GitHub OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws) to assume the AWS role.

## Remarks

- This package uses [Vite](https://vitejs.dev/).
- It also provides a `lint` command to ensure code means style and quality guidelines.
- This package also includes a utility script `src/utils/server/MapDataParser.ts` that can be used to convert KML data from Google My Maps to a JSON file for use by the website. To run that script, configure `VITE_GOOGLE_MAPS_KML_URL` in the `.env` file (obtain the URL by using the "Export to KML/KMZ" feature in Google My Maps while enabling the "Keep data up to date with network link KML (only usable online)." option), and then run `npx vite-node src/utils/server/MapDataParser.ts`.
- This package also includes a utility script `src/utils/server/GalleryImageImporter.ts` that can be used to move images exported from Lightroom to the appropriate folders, and create a corresponding `image-data.json` file for use by the image gallery. To run that script, run `npx vite-node src/utils/server/GalleryImageImporter.ts`. Note that this helper script does *not* set any album covers (`isAlbumCover: true` in the JSON), that needs to be done manually as that data does not exist in Lightroom.
- This package also includes a utility script `src/utils/server/ImageOptimizer.ts` that can be used to resize and optimize images. To run that script, run `npm run optimize-images` or `npx vite-node src/utils/server/ImageOptimizer.ts`. Note that this helper script will override the original images.
