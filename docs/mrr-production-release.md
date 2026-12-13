# MRR production release maintenance
## Source of truth
- assets/mrr-business.json: current public business settings and 25 repair labor/parts allowances. The generator presently controls the two detailed price tables, not all prose, example cards, payment policy or calculators.
- tools/shared-navigation.html: primary navigation for pages with the existing Main navigation landmark. Custom layouts retain their own nav until reviewed.
- assets/mrr-shared.css: conservative shared colors, focus indicators and reduced-motion settings. Keep page-specific photography and design.
Run python3 scripts/sync-site.py locally, review changes, then commit on a branch. Run python3 scripts/audit-site.py before creating a PR. The check mode lists unsynchronized pages; advisory findings do not constitute a clean audit.
## Release acceptance (owner or deployment reviewer)
- Verify Netlify builds and HTTPS, desktop and mobile rendering, menus, all 25 repair rows and three emergency examples. Check no unexpected layout shifts at 360, 768 and 1440 pixels.
- Confirm booking in Cloud Job Manager through a test request without creating an unwanted paid appointment. Confirm quote, cancellation and partner forms with designated test data; check receipt and delete test data. Do not enter actual payment information in automated tests.
- Verify the $249 diagnostic policy, current travel threshold, 2 PM ET cutoff and holiday treatment against business policy. No engine or generator repairs.
- Verify supplier prices and actual next-day availability; never automatically publish scraped or stale pricing.
- Check Google Search Console/Bing indexing and sitemap. Keep truthful, unique metadata and no fabricated reviews or locations.
- Maintain consent-based review and seasonal reminders inside Cloud Job Manager; configure with owner approval. No new messaging automation is activated by this PR.
- Review GitHub weekly quality and external-resource workflows. External HEAD failures are advisory and not proof of broken pages. Review action usage limits; do not enable paid overages.
- Back up through Git history and periodic private local clones. Netlify rollback and Git revert are recovery paths; database and third-party customer data backups need separate authorized configuration.
- Before changing any integration, confirm its permissions and supported configuration. No secrets in this public repository.
## Maintenance schedule
Weekly: review audit, booking and referral issues, supplier references due for review. Monthly: test forms and mobile layouts, review actual quotes and parts prices. Quarterly: review policies, access, dependencies, SEO and accessibility. Do not auto-deploy unreviewed rate changes.
## Remaining migration
Many legacy pages and some bespoke headers still need visual and content review. Shared navigation generator is available for standard headers; running it and reviewing its output completes the remaining static migration. Pricing prose and estimate cards are not yet generated. Browser-based performance/accessibility and security scanning, offsite backups, real-world booking tests and supplier price retrieval are not completed. Existing GitHub campground inventory refresh remains unchanged.
