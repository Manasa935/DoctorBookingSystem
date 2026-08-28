# Data sources and provenance

## Hospital master data

Primary source selected:
Government of India, Open Government Data Platform:
National Hospital Directory with Geo Code and additional parameters

Resource:
https://www.data.gov.in/resource/national-hospital-directory-geo-code-and-additional-parameters-updated-till-last-month

The resource page states that it contains fields including Sr_No, location coordinates, location, hospital name, hospital category and other hospital directory information. The catalog describes hospital location, category, systems of medicine, contact details, PIN, email, website and specializations.

This runnable project contains a small Hyderabad-focused development extract for convenience. The official resource should be used when you want to refresh/expand the dataset.

## Doctor data

The included doctor rows are synthetic development records. They are intentionally marked as synthetic in the database so the application does not misrepresent fictional people as real doctors.

To use a public/licensed doctor dataset:
1. Prepare a CSV with the same columns as `doctors.csv`.
2. Verify that the dataset permits your intended use.
3. Replace the file.
4. Run `npm run seed` against a fresh database.

Do not import private, scraped, or sensitive doctor/patient information.
