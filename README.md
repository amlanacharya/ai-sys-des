# ai-sys-des

One static page, `index.html`, with no build step.

## Adding a lesson

Lessons are plain text inside `<script type="text/plain" id="more">` (AI track) or `id="basics"`.

```
@id | Name | icon | color | Group
Subtitle.
metrics: A / B / C / D
learn: Point>2; Point>3
legend: req=request, data=data
ref: Paper or post title | https://example.com
nodes:
api 0,0 orange gear API~subtitle | Description.
edges: api>db
== Short name | Tag | Headline | Source
Paragraph.
> a line of code shown as a block
* Note label: note text.
add: api
flows: req:api>db
?? Question | Wrong | *Right | Wrong | Why.
```

`ref:` lines are listed on the lesson's last step, and on the home page for the AI track.
The `id` uses lowercase letters only. Interactive labs are pure functions in `LABS`, attached with `lab: name`.
