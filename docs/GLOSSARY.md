# Plain-English Glossary

- **Active Power (`kW`):** How much electrical power a circuit or building is using or generating at this exact second (measured in kilowatts).
- **Cumulative Generation / Energy (`kWh`):** The total amount of electricity generated or consumed over time (kilowatt-hours—just like the total distance on a car's odometer).
- **Current / Amperage (`A`):** The rate of electric charge flowing through a cable, measured in amperes (Amps).
- **Frequency (`Hz`):** The steady pulse rate of alternating current electricity on the power line (Bangladesh's national grid standard is `50.00 Hz`).
- **MQTT (Message Queuing Telemetry Transport):** A lightweight "radio broadcast" messaging protocol used by IoT hardware sensors to send small live readings quickly over a network.
- **MQTT Broker:** The central server that receives messages sent by hardware meters and passes them along to any listener subscribed to that topic.
- **MQTT Topic:** A named channel path (like `diu/campus/device1/telemetry`) that identifies which device is broadcasting its reading.
- **Power Factor (`PF`):** A score from `0.00` to `1.00` showing how efficiently electrical power is being used (`1.00` means zero wasted reactive power).
- **Row-Level Security (RLS):** Database rules in Supabase that let public website visitors safely *read* telemetry numbers without letting anyone edit or delete rows.
- **Supabase Realtime:** A live connection that automatically pushes newly inserted database rows straight to open web browsers without refreshing the page.
- **Voltage (`V`):** The electrical pressure pushing current through a wire (around `230 V` for single-phase campus feeders in Bangladesh).
