`- @doc/ADVERS_Product_and_Engineering_Build_Specification.md  here is the PRODUCT & ENGINEERING BUILD SPECIFICATION for this project , i want you to go through it and alos go through the application to know what was done and what needs to be done properlly 
- First  ill need an implimentation plan stating what need to be done properlly 
- secondly,  the project is using daizy UI SKILL, follow the already use design pattern of the application for any other adjustment 


## Update 
- I noticed that the Booster credentials is not listed at the /login page 
-the notification bell in the client app is taking the user to /booster/notifications.  tahtst not ok at all , create a notification page of client and direct the link to it 


- at the admin app, the /admin page and every other page for the admin is scrolling along side with the side nav, make the side nav to be fixed then the page can scroll without taking the side bar along
- 

- go through the ADVERS_Technical_Development_Brief.docx file and give me your thought 

- what do we need to impliment this 
Remaining production blockers
1. Yellow Card adapter (on-ramp, payout, webhook contract).
2. Real FX quotes, D-07 fee percentages, D-15 minimums.
3. Durable media storage + antivirus scan.
4. Email/SMS delivery provider.
5. Pre-payout finance approval.
6. CSP and external penetration test.
7. Staging rehearsal with production-shaped data.
8. Manual accessibility/contrast and load/performance testing.
9. ESLint configuration (current gate is typecheck + tests + build).

 
## update
- in the landing page, take out everything about SME including the billing we are not doing it any more 
- go through this the application and take out everythig concerning SME and 

- the payment gateway for this project is not decide yet, so take out YellowCard script, if ther is a button that makes peaople to pay for a service keep the button till we deside the right paymenmt gateway to be used
- read the  `ADVERS_Mobile_Overview_Page_Technical_Specification.docx` and give me a plan for the implimentation

- the mobile first has made the site look bad. The /portal/settings page forms are not well arrange in  desktop mode, no hangbuger to open the side bar and view other moduels, the dashboard is looking so bad 

- go through the `Advers_Privacy_Policy_Effective_28_December_2026.docx` and `Advers_Terms_of_Service_Effective_28_December_2026.docx` properlly, i want to include them in the site and application

- waht is your thought

- in the policy or priversy thing, include the social meadia links and other link provided
1. X :https://x.com/ADVERS_ad?s=20
2. Message Advers.com.ng on WhatsApp. https://wa.me/2347076128264
3. YouTube: https://youtube.com/@advers_ad?si=lSw4dEu-0FMSgdN9


- using the `PH Modified Advert Rate Card January 2026.pdf` i want to impliment 

Note: this update i to bring in a perfect parameter to register radio stations and thier advertisment serssions at the admin section of this appliction so it will be displayed in a particuler radio channel view page when for the client to see
Note: when a client is booking a particuler radio session, the selected options from the fam details page should make up a campaign booking and it will be sent to the admin then the booking status becomes `In Review`, when the admin approves it, it changes to approve, then a payment buton will be enabled for the client to pay fr the sheduled campaign

You are working on the Radio Adverts module of my application. I'm attaching
radio_adverts_schema.sql. Treat it as the source of truth for the database design.

GOAL
Admins must be able to register radio stations, their advert categories, and the
time slots in which each category is available, with a price for each combination.
Customers then get a price for an advert based on station, category option, air
date/time and brand type.

HOW THE SCHEMA WORKS
- radio_stations: the channels (Cool FM, Wazobia FM, Nigeria Info, Kids FM).
- ad_categories: advert types (Spot, Hype, Sponsorship, Announcement, etc.).
  pricing_mode = TIMED means price depends on the time slot. FLAT means one price,
  no slot (news mention, outdoor broadcast, jingle production).
- ad_category_options: sizes inside a category (15s/30s/45s/60s, 5/10/15/30 mins,
  1-50 words).
- time_slots: Morning 5am-12pm, Afternoon 12pm-4pm, Evening 4pm-10pm, Night
  10pm-5am (crosses midnight), Weekend (all day). Shared by all stations.
- station_categories: switches a category on or off for a station.
- ad_rates: the price for (station, option, time slot). A row existing means that
  slot is available. A missing row means it is not. time_slot_id NULL = flat item.
- alcohol_rules: for alcoholic brands, anything aired 8pm-12am on weekdays is
  charged at the EVENING slot rate.
- surcharges, volume_discounts, tax_settings: percentages stored as data, never
  hardcoded.

RULES YOU MUST FOLLOW
1. Never hardcode prices, slots, surcharges, discounts or tax rates. Read them from
   the tables.
2. Never overwrite a rate. To change a price, set effective_to on the old row and
   insert a new row with a new effective_from.
3. Resolve the time slot from air date + air time. Weekdays are Mon-Fri, weekends
   are Sat-Sun. Handle the Night slot crossing midnight.
4. Apply the alcohol rule before normal slot resolution.
5. Only show slots that have an active ad_rates row for the chosen station and
   option. Hide the slot picker for FLAT categories.
6. Price calculation order:
   a) unit price from the lookup query (at the bottom of the SQL file)
   b) multiply by quantity
   c) add selected surcharges (percent of the subtotal)
   d) subtract the volume discount matching the subtotal
   e) add VAT 7.5% and NBC levy 1.5% (read from tax_settings)
   Currency is NGN.

BUILD THESE (in order)
1. Run the schema and seed data. Create models/entities for every table.
2. Admin CRUD: stations, categories, category options, time slots, surcharges,
   volume discounts, tax settings.
3. Admin rate matrix: choose a station and a category, then show a grid with time
   slots as rows and options as columns. Saving creates or updates ad_rates rows.
   Blank cells mean not available. Show an "end-date old rate" flow when a price
   changes.
4. A price quote endpoint taking: station_id, option_id, quantity, air_date,
   air_time, is_alcoholic, surcharge_codes[]. It returns the unit price, slot used,
   surcharges, discount, VAT, levy and grand total.
5. Validation: reject prices below 0, overlapping effective dates for the same
   station/option/slot, and quotes for unavailable slots.

Ask me before changing the schema. If something is unclear, ask instead of guessing.

### UPDATE

- At the admin app, the `/admin/radio` screen in the Rate Matrix tab. The Live Appearance(FLAT) category is not Flat totally, is has a price diffrent in Weekday and Weekend for it's bothe time slot

- At the `/portal/channels/fm-radio` page are the list of the radio stations. To make things looks seamlessly siple for the users, when a radio station is clicked, it should display all the categorys in a card, and since some category have diffrent parameters this will be so nice, so doing this, when a category is cliked it should open another page showing the parameters belonging to that category for booking also note that each booking should have an optional field for media submission for the radio booking and they should be mp3 formart

- i noticed that at the `/portal/channels/fm-radio/1/hype` page for instace the at the `Available time slots (only slots with an active rate for this option)` section, only the `Weekend` that is displaying, the rest is not showing. whay is it like that?
- i will like all the time slot for the selected radio advertising category to be displayed if they have value

- for category with price model `FLAT_BY_DAY(seperate weekday & weekend prices, no slot)` option the options shoud show in the `/portal/channels/fm-radio/1/live_appearance` page for instace. Instead of showing `This category is priced by day type (weekday or weekend). No time slot is required; the rate for the selected air date's day type is used.`, display the weekday and weekend for selection by the client becasue each has it own flat price 

- on the mobile view for the client, there are things i want to take off, first when click of any on any campaign channel it should take the user to the channel view page to see all the company that is doing that same advert just like it's done on the window view 

- i want every media upload to be saved into cloudinary and the media url should be stored in the database 
1. Cloud name: dv9a7vum
2. API Secret: JZ6M-GfID2l_HiVWN69d8Gnj2A0
3. API Key: 178438799816251
4. Key Name: advers


- on the `/portal/channels/fm-radio/1` page for instace the radio category lists, dont display the category item only display a discription for those category

- At the home page, make the hero 1 view hight.
- i want to be able to upload the image logo of a radio station during station ragistration.
- this application is meant for two diffrent users including the Admin. The Advertiser and the AdBoosters, so when signing up they should be able to diffrenciate the concern, sign up as an Advertiser or sign up as an Adbooster, it can be more like a switch.
- At the `/portal/dashboard` page, remove the `Campaign spend` KPI. Also remove the `Create Campaign` buttonwith it's form

- when sending the application url to a friend on a platform like whatsap, it should display the logo.png angn not something else
- a booster should be able to share a job, admin too shoul be able to see a share. also arrange the jobs accross admin , client and booster in a card
- any user that create a job ether admin or client they sould be a ble to clik the card and view the job
- the radio stations should be segmented into diffrent states for instace Cool FM, ther\e is cool fm in portharcourt, lagos etc. The reason is because each states have diffrent rate for the each category items so that means at the clent side for instance when a user clicks on FM and then the card list of the radio station of it's kind when any of it is cliked it opens another page listing out all the category for that radio station and when

- at the admin side, take off the listed modules
1. Channel Specs
2. Trust & Dispute
3. Proof of Performance 
4. AdBooster Network
5. Marketplace Moderation

- in the `/admin/moderation` first `All Campaign` tab should be the first secondly display all the the campaigns in a card, also they should be a view page to view the campaign details and media provided  when a user clicks on the campaign card. at the side bare remove the badge `3 New` in the `Campaign Moderation` nav

- In the `Media Inventory` module let the module display al the media uploaded into cloudinary form all the campaigns that wer rejected, and approved but completed campaigns so that the admin user can manage by deleting the file from cloudinary for storage management.

- in this `/portal/campaigns` page 

### Answer
1. Admin approve before payment
2. Campaign delete should be soft archive
3. ignore this for now
4. Dont remove the Ernings & Withdrawals for the AdBooster
5. when the campaign is approved by the admin, the client can click on the campaign and make payment, a paystack payment gatway will be initialized, but currently we dont have paystack account yet so we will wait
6. yes, introduce them

## Update
- when adding a billboard into the selected billbord chanael either static or led billboard, they shuld be a bilboard company name , location, dimention of the bord


- they should not be Availability & time slots in billboard, remove it form the form. Also at the client side whn clike on static billboard for instace and then select an uploaded billboard, they should be able to select how many weeks they want because the price is per weeks and the page should display to the clent the total sum of the bill, note for a client to book a billbord, they need to upload a file, for static bilboard, it should be an image but for the other it should be a video.

- For admin .. allow admin will uploading billboard type.. to specify portrait or landscape.

- the billbord form seems to be the same for both digital and static, they should be a bilboard type foreld to select either static or digital, with this it can be sorted out and when the client clicks on Digital bilboard they will only see all the registerd digital billboards

- the ADVERS POSTS display on the client dashboard page suppose to display the avert posted by advers at the admin section and they should always be an initial carosel that has a button for a clent to request for thier product to be advertised in the application.At the admin ADVERS Posts form make the `Image URL` field to be a file upload and note the post can either be an image of a video because it will be displayed as a caroucel. I want the ADVRES post to aslo be displayed at the adbooster dashboard an not just for the client dashboard

- in `/channels/static-billboards/cmyam1nds00069x69bnhnlszu` for instance at the `Book this billboard` section, the Number of the rate fild is not visible, the client cant see it because it it whice alongside with the field background color, you can make the content of the number field to have the brand orange color

- the ADVERS post on the AdBooster dashboard is still displaying the big card on mobile view, use the exactly way it is display on client side, and note, the KPI should should come first on desktop mode but the onmobie the mobile advers post display first

- i would like the advers post request form to take file, which meand that the admin inbox will also preview and download file 


- for the ADVERS Post accross the two place client and AdBooster dashboard, use the video `https://res.cloudinary.com/dv9a7vum/video/upload/v1798737306/Advers_Launch_16x9.mp4` for the initial post . the video is the advers launch video and it is 16:9 mp4 