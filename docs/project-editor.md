# Project pages and Design Notes

A project still needs a title and a short summary. Its thumbnail and description
are optional. The public page uses the same warm palette as the rest of ATFolio.

The editor uses the shared `useProjectEditor`, `FormattingControls`,
`ThumbnailPicker`, `SaveBar`, audio recorder and JSON-file helpers in
`pages/project-page/editor/`. Document schemas, media nodes, section helpers and
PDS media handling live in `projects/`, so record writes and collaboration use
the same document format as the editor. Page actions use the shared UI components;
sharing and browser tab titles are unchanged.

## Sections

Design Notes is made from sections with editable titles. Authors can add, reorder
and remove sections, and choose a layout:

- Text and media stacked vertically
- Text left, media right
- Media left, text right
- A two-column gallery

On narrow screens, columns stack for reading. The public page leaves out empty
sections. It does not display an empty Design Notes area. Multiple named sections
provide an automatically generated page directory; authors do not maintain a
second list of links.

Section boundaries are ordinary H2 headings in the existing Tiptap document.
`sectionLayout` on the heading stores the layout, and `sectionId` keeps a stable
identity while editing. Documents saved before this editor remain readable:
existing H2s become sections, and content before the first H2 is kept as an
introduction. The remaining paragraph, media and list nodes keep their order.

## Images

Resizing changes the amount of page width an image uses. Cropping changes which
part of it is visible. The editor stores width, alignment, crop ratio, focal
position and zoom on the image node, together with an optional caption and alt
text. Cropping is non-destructive: the original image blob is kept, so resetting
the crop restores it without another upload.

The image node retains its `mediaCid`. Saving and accepting collaborators' versions
continue to use the existing PDS blob handling. Both the Tiptap JSON and generated
HTML carry the presentation settings. Older image nodes use the default full-width,
centered presentation with their original aspect ratio.

The existing limits are unchanged: at most five images, each up to 1 MB; audio and
GLB files up to 10 MB each; at most 20 media blocks in a project. Adding sections
does not increase the total upload allowance.

## 3D and other media

GLB models remain interactive through `model-viewer`, including rotation and
zoom. Authors can place them within their project content. YouTube embeds and
audio recordings continue to use the same document and PDS storage as before.

## Collaboration review

The review page compares captions as description text. It also warns when
section layouts, image sizes/crops, model display sizes, or text formatting differ,
even if the visible words are identical. Taking the other version replaces these
settings together with the content. PDS URLs, blob references and section IDs are
excluded from that presentation comparison, because copying a project can rewrite
them without changing its appearance.
