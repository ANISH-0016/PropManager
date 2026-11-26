# Screen wireframes

Each pair shows a phone and a laptop. The header always has the role switch. The laptop sidebar ends with the current identity. The tablet keeps bottom navigation and uses a split tenant view from 768 px.

## 1. Home / Role selection

```text
Phone
+------------------------------------+
| Mark   [Tenant | Property manager] |
| Building maintenance,              |
| in one place                       |
| [Continue as tenant]               |
| [Continue as property manager]     |
| Recent activity                    |
| Action · technician · time         |
| Home | Requests | New | Help       |
+------------------------------------+

Laptop
+------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager] |
| Sidebar  | Building maintenance, in one place | Building drawing |
|          | Tenant card               | Property manager card     |
|          | Recent activity · technician · time                   |
| Identity |                                                       |
+------------------------------------------------------------------+
```

## 2. My requests

```text
Phone
+------------------------------------+
| Mark   [Tenant | Property manager] |
| My requests                        |
| [New request]                      |
| Tenant · Room · [Edit details]       |
| [Filters]                          |
| Request ID · priority              |
| Issue · unit · category            |
| Status · target · technician       |
| Updated time                       |
| Home | Requests | New | Help       |
+------------------------------------+

Laptop
+--------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager]   |
| Sidebar  | My requests                               [New request] |
|          | Name · room [Edit details]        [Status]        [Sort]       |
|          | Request cards             | Selected request detail     |
|          | ID, priority, issue       | or select-a-request message |
|          | Status, technician, due   |                             |
| Identity |                                                         |
+--------------------------------------------------------------------+
```

## 3. New request

```text
Phone
+------------------------------------+
| Mark   [Tenant | Property manager] |
| Saved room                      |
| Category [select]                  |
| Emergency 1h | High 4h             |
| Normal 24h   | Low 72h             |
| Description [text]                 |
| At least 10 characters  0 / 500    |
| [Submit] [Back]                    |
| Home | Requests | New | Help       |
+------------------------------------+

Laptop
+------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager] |
| Sidebar  |                      New request                      |
|          |               Saved room · Category [select]       |
|          |               Priority [Emergency][High][Normal][Low] |
|          |               Description [text]    0 / 500           |
|          |               [Submit] [Back]                         |
| Identity |                                                       |
+------------------------------------------------------------------+
```

## 4. Request detail

```text
Phone
+------------------------------------+
| Mark   [Tenant | Property manager] |
| [Back]  ID · status                |
| Description                        |
| New > Dispatched > In progress     |
| > Completed                        |
| Unit, tenant, priority, tech       |
| Target and last update             |
| Timeline · [Comment]               |
| Manager actions when permitted     |
| Home | Requests | New | Help       |
+------------------------------------+

Laptop
+-----------------------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager]                  |
| Sidebar  | List or table             | [Back] ID · status                         |
|          |                           | Description                                |
|          |                           | New > Dispatched > In progress > Completed |
|          |                           | Facts and technician                       |
|          |                           | Timeline and comment                       |
|          |                           | Assign / Reassign / Complete               |
| Identity |                                                                        |
+-----------------------------------------------------------------------------------+
```

## 5. Manager dashboard

```text
Phone
+---------------------------------------------+
| Mark   [Tenant | Property manager]          |
| Manager dashboard · [Export]                |
| [New]       [Unassigned]                    |
| [Dispatched][In progress]                   |
| [Overdue]   [Completed]                     |
| Average assignment time                     |
| Overdue list · [Filters]                    |
| Request cards                               |
| Home | Dashboard | Technicians | Log | Help |
+---------------------------------------------+

Laptop
+---------------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager]          |
| Sidebar  | Manager dashboard                              [Export CSV]    |
|          | [New][Unassigned][Dispatched][In progress][Overdue][Completed] |
|          | Average time to assignment     | Overdue requests              |
|          | [Search] [Status] [Priority] [Category] [Reset filters]        |
|          | Request table                  | Sticky request detail         |
| Identity |                                                                |
+---------------------------------------------------------------------------+
```

## 6. Technicians

```text
Phone
+---------------------------------------------+
| Mark   [Tenant | Property manager]          |
| Technicians                                 |
| [Name] [Trade] [Add technician]                 |
| Name | Trade | Availability                 |
| Open jobs · [Remove] |
| Home | Dashboard | Technicians | Log | Help |
+---------------------------------------------+

Laptop
+---------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager]    |
| Sidebar  | Technicians                                              |
|          | Avatar and name       | Trade | Availability | Open jobs · [Remove] |
| Identity |                                                          |
+---------------------------------------------------------------------+
```

## 7. Dispatch log

```text
Phone
+---------------------------------------------+
| Mark   [Tenant | Property manager]          |
| Dispatch log                                |
| [Filters]                                   |
| Scrollable log table                        |
| Time | Request | Technician                 |
| Action | Note                               |
| Home | Dashboard | Technicians | Log | Help |
+---------------------------------------------+

Laptop
+-------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager]  |
| Sidebar  | Dispatch log                                           |
|          | [Action] [Technician]                                  |
|          | Time | Request | Technician and avatar | Action | Note |
| Identity |                                                        |
+-------------------------------------------------------------------+
```

## 8. About / Help

```text
Phone
+------------------------------------+
| Mark   [Tenant | Property manager] |
| About / Help                       |
| How dispatch works (5 steps)       |
| Demo limits                        |
| Sample data                        |
| [Start empty] [Load sample data]   |
| Home | Requests | New | Help       |
+------------------------------------+

Laptop
+------------------------------------------------------------------+
| PropManager                          [Tenant | Property manager] |
| Sidebar  | About / Help                                          |
|          | Numbered dispatch steps                               |
|          | Demo limits and role checks                           |
|          | Manager workspace data: [Start empty] [Load sample data] |
| Identity |                                                       |
+------------------------------------------------------------------+
```

## 9. Tenant details

```text
Phone                        Laptop
+------------------------+   +---------------------------------------------+
| Header role switch     |   | Header role switch                          |
| Your tenant details    |   | Sidebar | Your tenant details               |
| Your name [           ]|   |         | Your name [                    ]  |
| Unit or room ID [     ]|   |         | Unit or room ID [              ]  |
| [Save details] [Back]  |   |         | [Save details] [Back]             |
| Bottom navigation      |   |         |                                   |
+------------------------+   +---------------------------------------------+
```

The technician roster has a name and trade form above the table. Remove asks for confirmation and gives the number of affected open jobs.
