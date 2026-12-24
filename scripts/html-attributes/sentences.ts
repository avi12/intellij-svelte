// What an attribute does and what each of its values means, for the ones the editor's data says nothing of: written from
// the HTML standard and the drafts the browser data links to. The key is the attribute, or `element attribute` where the
// attribute means something else on another element.

/** An attribute with a closed list of values, each with its own sentence. */
export interface AttributeText {
  text: string;
  values: Readonly<Record<string, string>>;
}

const BLOCKING: AttributeText = {
  text: "Holds back what it names until this resource is loaded.",
  values: {
    render: "The page is not painted before the resource is loaded."
  }
};

export const SENTENCES: Readonly<Record<string, AttributeText | string>> = {
  alpha: "Lets the user choose how transparent the color is.",
  attributionsourceid: "Numbers the campaign of the link for Safari's private click measurement.",
  autolocate: "Locates the user as soon as the element shows, if permission was given before.",
  blocking: BLOCKING,
  "canvas content": {
    text: "Sets whether what is inside the canvas is laid out, so it can be drawn into the canvas.",
    values: {
      fallback: "What is inside shows only where the canvas does not work.",
      drawable: "What is inside is laid out, and what is marked drawable can be drawn with drawElementImage()."
    }
  },
  checked: "Whether the checkbox or radio button is selected by default.",
  closedby: {
    text: "Sets what closes the dialog besides code.",
    values: {
      any: "A click outside the dialog closes it, and so does Esc or the back gesture.",
      closerequest: "Esc or the back gesture closes the dialog, a click outside does not.",
      none: "Only code closes the dialog."
    }
  },
  colorspace: {
    text: "Sets the color space of the color the user picks.",
    values: {
      "limited-srgb": "The color is in sRGB with 256 steps for each channel.",
      "display-p3": "The color is in Display P3, which has more vivid colors."
    }
  },
  colspan: "The number of columns the cell spans.",
  command: {
    text: "What the button does to the element commandfor names; a command of your own starts with two hyphens.",
    values: {
      "show-modal": "Opens the dialog above the page, which cannot be used meanwhile.",
      close: "Closes the dialog.",
      "request-close": "Asks the dialog to close, which its cancel event can prevent.",
      "show-popover": "Shows the popover.",
      "hide-popover": "Hides the popover.",
      "toggle-popover": "Shows the popover, or hides it when it is showing."
    }
  },
  commandfor: "The id of the dialog, popover or other element the button's command goes to.",
  controlslist: {
    text: "Names the controls the browser leaves out of the ones it shows.",
    values: {
      nodownload: "There is no control for downloading the file.",
      nofullscreen: "There is no control for full screen.",
      noremoteplayback: "There is no control for playing on another device."
    }
  },
  coords: "The coordinates of the area's shape, in the unit the shape needs.",
  credentialless:
    "Loads the frame without cookies or stored data, so a page with a strict embedder policy can show it.",
  dirname: "The name of the form field that sends the text direction of this control.",
  disablepictureinpicture: "Asks the browser not to offer picture in picture for the video.",
  disableremoteplayback: "Asks the browser not to offer playing on another device, such as a television.",
  drawable: "Lets the canvas the element is in draw it with drawElementImage().",
  elementtiming: "Reports when the element is painted to PerformanceObserver, under the name given.",
  fetchpriority: {
    text: "Tells the browser how important the resource is next to others of its kind.",
    values: {
      high: "Loads the resource before others of its kind.",
      low: "Loads the resource after others of its kind.",
      auto: "The browser decides when the resource is loaded."
    }
  },
  focusgroup: "Lets the arrow keys move the focus between the elements inside, as in the widget it names.",
  focusgroupstart: "Makes the element the first one the Tab key reaches in its focus group.",
  headers: "The ids of the header cells that apply to this cell.",
  headingoffset: "Adds a number from 0 to 8 to the level of each heading inside.",
  headingreset: "Keeps the heading offsets of the elements around this one from the headings inside.",
  hreftranslate: "The language the browser is asked to translate the linked page to.",
  imagesizes: "The width the preloaded image shows at, for each media condition, as sizes on an image.",
  imagesrcset: "The images to choose the preloaded one from, as srcset on an image.",
  "img controls": "Lets the browser show controls over the image, such as one for viewing it full screen.",
  interestfor: "The id of the element told when the user shows interest in this one, by hover, focus or long press.",
  "link disabled": "Keeps the stylesheet from being loaded and applied until the attribute is removed.",
  list: "The id of a datalist that offers suggested values for this input.",
  loading: {
    text: "Sets whether to load at once, or only when it comes near the part of the page in view.",
    values: {
      lazy: "Loads when it comes near the part of the page in view.",
      eager: "Loads at once, wherever it is in the page."
    }
  },
  manifest: "The address of the web app manifest to install; the page's own when not given.",
  manifestid: "The id the manifest has to have, so no other app is installed.",
  mediagroup: "Obsolete name that linked media elements to play in sync.",
  "model autoplay": "Starts the model's animation by itself.",
  "model height": "The height the model shows at, in pixels.",
  "model loop": "Starts the model's animation again at its end.",
  "model src": "The address of the 3D model.",
  "model width": "The width the model shows at, in pixels.",
  onformchange: "Obsolete event handler attribute for a change in any control of the form.",
  onforminput: "Obsolete event handler attribute for input in any control of the form.",
  onmousewheel: "Obsolete event handler attribute for the mouse wheel turning over the element.",
  onpagehide: "Event handler attribute run when the user navigates away from the page.",
  onpageshow: "Event handler attribute run when the page becomes visible, including from the history cache.",
  pattern: "A regular expression the value must match to be valid.",
  playsinline: "Plays the video in its place in the page, not full screen at once.",
  poster: "The URL of an image shown until the video plays or the user seeks.",
  privatetoken: "The private state token operation, as JSON, that the frame's request carries out.",
  referrerpolicy: {
    text: "Sets how much of this page's address the request for the linked page tells.",
    values: {
      "no-referrer": "Tells nothing of this page.",
      "no-referrer-when-downgrade": "Tells the whole address, but nothing when going from https to http.",
      "same-origin": "Tells the whole address to pages of the same site address, and nothing to others.",
      origin: "Tells only the site's address, without the path.",
      "strict-origin": "Tells only the site's address, and nothing when going from https to http.",
      "origin-when-cross-origin": "Tells the whole address to pages of the same site address, and others only that.",
      "strict-origin-when-cross-origin":
        "Tells the whole address to pages of the same site address, others only that, and nothing from https to http.",
      "unsafe-url": "Tells the whole address to every page, http ones included."
    }
  },
  rel: "What the page the form opens is to this one, such as noopener or noreferrer.",
  role: "Sets the ARIA role of the element, which tells assistive technology what it is.",
  rowspan: "The number of rows the cell spans.",
  scope: "Which cells the header cell applies to: row, col, rowgroup or colgroup.",
  scoped: "Obsolete flag that limited a style element's rules to its parent element.",
  seamless: "Obsolete flag that made an iframe render as part of its parent document.",
  shadowrootclonable: "Lets cloneNode copy the shadow root with its host.",
  shadowrootcustomelementregistry:
    "Leaves the shadow root without a registry of custom elements, so code can give it its own.",
  shadowrootdelegatesfocus:
    "Gives the focus to the first element that takes it when the shadow root's host is focused.",
  shadowrootmode: {
    text: "Makes the template the shadow root of its parent.",
    values: {
      open: "Scripts of the page reach the shadow root through the host's shadowRoot.",
      closed: "The host's shadowRoot is null, so scripts of the page do not reach the shadow root."
    }
  },
  shadowrootreferencetarget:
    "The id of the element in the shadow root that a label or another reference to the host is meant for.",
  shadowrootserializable: "Lets getHTML write the shadow root out.",
  shadowrootslotassignment: {
    text: "Sets how elements find their slot.",
    values: {
      named: "An element goes to the slot its slot attribute names.",
      manual: "Scripts give each slot its elements, with assign()."
    }
  },
  shape: "The shape of the clickable area: rect, circle, poly or default.",
  sorted: "Marks the direction a column is sorted in.",
  "source height": "The height of the image in pixels, which gives its aspect ratio before it loads.",
  "source width": "The width of the image in pixels, which gives its aspect ratio before it loads.",
  span: "The number of columns the element spans.",
  stagemode: {
    text: "Sets how the user may move the model.",
    values: {
      none: "The user cannot move the model.",
      orbit: "The user can turn the model."
    }
  },
  step: "The granularity the value must follow, such as the step between allowed numbers.",
  switch: "Shows the checkbox as a switch.",
  "template for": "The name of the marker in the page where the template's content goes as the page streams in.",
  watch: "Gives the location each time it changes, not only once.",
  webkitdirectory: "Lets the user choose a folder, all of whose files are given.",
  writingsuggestions: {
    text: "Sets whether the browser suggests how to go on while the user types.",
    values: {
      true: "The browser may suggest how to go on.",
      false: "The browser makes no suggestions."
    }
  }
};
