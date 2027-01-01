---
title: Edge-O-Matic
layout: legacy-settings
---
<!-- This legacy URL uses the same JSON as Other content > Device settings. -->
[All device settings](./other-content/settings/)

{% for device in site.data.settings %}{% if device.id == 'Edge-O-Matic-Configuration.md' %}
# {{ device.name | escape }}

{{ device.description | escape }}

{% for section in device.groups %}
### {{ section.title | escape }}

<table>
  <thead><tr><th>Setting</th><th>Value</th></tr></thead>
  <tbody>{% for pair in section.values %}<tr><td>{{ pair[0] | escape }}</td><td>{{ pair[1] | escape }}</td></tr>{% endfor %}</tbody>
</table>
{% endfor %}
{% endif %}{% endfor %}
