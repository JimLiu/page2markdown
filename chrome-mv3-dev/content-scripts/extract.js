var extract = (function() {
  "use strict";
  function defineContentScript(definition2) {
    return definition2;
  }
  const browser$1 = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
  const browser = browser$1;
  function extend(destination) {
    for (var i = 1; i < arguments.length; i++) {
      var source = arguments[i];
      for (var key in source) {
        if (source.hasOwnProperty(key)) destination[key] = source[key];
      }
    }
    return destination;
  }
  function repeat(character, count) {
    return Array(count + 1).join(character);
  }
  function trimLeadingNewlines(string) {
    return string.replace(/^\n*/, "");
  }
  function trimTrailingNewlines(string) {
    var indexEnd = string.length;
    while (indexEnd > 0 && string[indexEnd - 1] === "\n") indexEnd--;
    return string.substring(0, indexEnd);
  }
  function trimNewlines(string) {
    return trimTrailingNewlines(trimLeadingNewlines(string));
  }
  var blockElements = [
    "ADDRESS",
    "ARTICLE",
    "ASIDE",
    "AUDIO",
    "BLOCKQUOTE",
    "BODY",
    "CANVAS",
    "CENTER",
    "DD",
    "DIR",
    "DIV",
    "DL",
    "DT",
    "FIELDSET",
    "FIGCAPTION",
    "FIGURE",
    "FOOTER",
    "FORM",
    "FRAMESET",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "HEADER",
    "HGROUP",
    "HR",
    "HTML",
    "ISINDEX",
    "LI",
    "MAIN",
    "MENU",
    "NAV",
    "NOFRAMES",
    "NOSCRIPT",
    "OL",
    "OUTPUT",
    "P",
    "PRE",
    "SECTION",
    "TABLE",
    "TBODY",
    "TD",
    "TFOOT",
    "TH",
    "THEAD",
    "TR",
    "UL"
  ];
  function isBlock(node) {
    return is(node, blockElements);
  }
  var voidElements = [
    "AREA",
    "BASE",
    "BR",
    "COL",
    "COMMAND",
    "EMBED",
    "HR",
    "IMG",
    "INPUT",
    "KEYGEN",
    "LINK",
    "META",
    "PARAM",
    "SOURCE",
    "TRACK",
    "WBR"
  ];
  function isVoid(node) {
    return is(node, voidElements);
  }
  function hasVoid(node) {
    return has(node, voidElements);
  }
  var meaningfulWhenBlankElements = [
    "A",
    "TABLE",
    "THEAD",
    "TBODY",
    "TFOOT",
    "TH",
    "TD",
    "IFRAME",
    "SCRIPT",
    "AUDIO",
    "VIDEO"
  ];
  function isMeaningfulWhenBlank(node) {
    return is(node, meaningfulWhenBlankElements);
  }
  function hasMeaningfulWhenBlank(node) {
    return has(node, meaningfulWhenBlankElements);
  }
  function is(node, tagNames) {
    return tagNames.indexOf(node.nodeName) >= 0;
  }
  function has(node, tagNames) {
    return node.getElementsByTagName && tagNames.some(function(tagName) {
      return node.getElementsByTagName(tagName).length;
    });
  }
  var rules = {};
  rules.paragraph = {
    filter: "p",
    replacement: function(content) {
      return "\n\n" + content + "\n\n";
    }
  };
  rules.lineBreak = {
    filter: "br",
    replacement: function(content, node, options) {
      return options.br + "\n";
    }
  };
  rules.heading = {
    filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
    replacement: function(content, node, options) {
      var hLevel = Number(node.nodeName.charAt(1));
      if (options.headingStyle === "setext" && hLevel < 3) {
        var underline = repeat(hLevel === 1 ? "=" : "-", content.length);
        return "\n\n" + content + "\n" + underline + "\n\n";
      } else {
        return "\n\n" + repeat("#", hLevel) + " " + content + "\n\n";
      }
    }
  };
  rules.blockquote = {
    filter: "blockquote",
    replacement: function(content) {
      content = trimNewlines(content).replace(/^/gm, "> ");
      return "\n\n" + content + "\n\n";
    }
  };
  rules.list = {
    filter: ["ul", "ol"],
    replacement: function(content, node) {
      var parent = node.parentNode;
      if (parent.nodeName === "LI" && parent.lastElementChild === node) {
        return "\n" + content;
      } else {
        return "\n\n" + content + "\n\n";
      }
    }
  };
  rules.listItem = {
    filter: "li",
    replacement: function(content, node, options) {
      var prefix = options.bulletListMarker + "   ";
      var parent = node.parentNode;
      if (parent.nodeName === "OL") {
        var start = parent.getAttribute("start");
        var index = Array.prototype.indexOf.call(parent.children, node);
        prefix = (start ? Number(start) + index : index + 1) + ".  ";
      }
      var isParagraph = /\n$/.test(content);
      content = trimNewlines(content) + (isParagraph ? "\n" : "");
      content = content.replace(/\n/gm, "\n" + " ".repeat(prefix.length));
      return prefix + content + (node.nextSibling ? "\n" : "");
    }
  };
  rules.indentedCodeBlock = {
    filter: function(node, options) {
      return options.codeBlockStyle === "indented" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
    },
    replacement: function(content, node, options) {
      return "\n\n    " + node.firstChild.textContent.replace(/\n/g, "\n    ") + "\n\n";
    }
  };
  rules.fencedCodeBlock = {
    filter: function(node, options) {
      return options.codeBlockStyle === "fenced" && node.nodeName === "PRE" && node.firstChild && node.firstChild.nodeName === "CODE";
    },
    replacement: function(content, node, options) {
      var className = node.firstChild.getAttribute("class") || "";
      var language = (className.match(/language-(\S+)/) || [null, ""])[1];
      var code = node.firstChild.textContent;
      var fenceChar = options.fence.charAt(0);
      var fenceSize = 3;
      var fenceInCodeRegex = new RegExp("^" + fenceChar + "{3,}", "gm");
      var match;
      while (match = fenceInCodeRegex.exec(code)) {
        if (match[0].length >= fenceSize) {
          fenceSize = match[0].length + 1;
        }
      }
      var fence = repeat(fenceChar, fenceSize);
      return "\n\n" + fence + language + "\n" + code.replace(/\n$/, "") + "\n" + fence + "\n\n";
    }
  };
  rules.horizontalRule = {
    filter: "hr",
    replacement: function(content, node, options) {
      return "\n\n" + options.hr + "\n\n";
    }
  };
  rules.inlineLink = {
    filter: function(node, options) {
      return options.linkStyle === "inlined" && node.nodeName === "A" && node.getAttribute("href");
    },
    replacement: function(content, node) {
      var href = node.getAttribute("href");
      if (href) href = href.replace(/([()])/g, "\\$1");
      var title = cleanAttribute(node.getAttribute("title"));
      if (title) title = ' "' + title.replace(/"/g, '\\"') + '"';
      return "[" + content + "](" + href + title + ")";
    }
  };
  rules.referenceLink = {
    filter: function(node, options) {
      return options.linkStyle === "referenced" && node.nodeName === "A" && node.getAttribute("href");
    },
    replacement: function(content, node, options) {
      var href = node.getAttribute("href");
      var title = cleanAttribute(node.getAttribute("title"));
      if (title) title = ' "' + title + '"';
      var replacement;
      var reference;
      switch (options.linkReferenceStyle) {
        case "collapsed":
          replacement = "[" + content + "][]";
          reference = "[" + content + "]: " + href + title;
          break;
        case "shortcut":
          replacement = "[" + content + "]";
          reference = "[" + content + "]: " + href + title;
          break;
        default:
          var id = this.references.length + 1;
          replacement = "[" + content + "][" + id + "]";
          reference = "[" + id + "]: " + href + title;
      }
      this.references.push(reference);
      return replacement;
    },
    references: [],
    append: function(options) {
      var references = "";
      if (this.references.length) {
        references = "\n\n" + this.references.join("\n") + "\n\n";
        this.references = [];
      }
      return references;
    }
  };
  rules.emphasis = {
    filter: ["em", "i"],
    replacement: function(content, node, options) {
      if (!content.trim()) return "";
      return options.emDelimiter + content + options.emDelimiter;
    }
  };
  rules.strong = {
    filter: ["strong", "b"],
    replacement: function(content, node, options) {
      if (!content.trim()) return "";
      return options.strongDelimiter + content + options.strongDelimiter;
    }
  };
  rules.code = {
    filter: function(node) {
      var hasSiblings = node.previousSibling || node.nextSibling;
      var isCodeBlock = node.parentNode.nodeName === "PRE" && !hasSiblings;
      return node.nodeName === "CODE" && !isCodeBlock;
    },
    replacement: function(content) {
      if (!content) return "";
      content = content.replace(/\r?\n|\r/g, " ");
      var extraSpace = /^`|^ .*?[^ ].* $|`$/.test(content) ? " " : "";
      var delimiter = "`";
      var matches = content.match(/`+/gm) || [];
      while (matches.indexOf(delimiter) !== -1) delimiter = delimiter + "`";
      return delimiter + extraSpace + content + extraSpace + delimiter;
    }
  };
  rules.image = {
    filter: "img",
    replacement: function(content, node) {
      var alt = cleanAttribute(node.getAttribute("alt"));
      var src = node.getAttribute("src") || "";
      var title = cleanAttribute(node.getAttribute("title"));
      var titlePart = title ? ' "' + title + '"' : "";
      return src ? "![" + alt + "](" + src + titlePart + ")" : "";
    }
  };
  function cleanAttribute(attribute) {
    return attribute ? attribute.replace(/(\n+\s*)+/g, "\n") : "";
  }
  function Rules(options) {
    this.options = options;
    this._keep = [];
    this._remove = [];
    this.blankRule = {
      replacement: options.blankReplacement
    };
    this.keepReplacement = options.keepReplacement;
    this.defaultRule = {
      replacement: options.defaultReplacement
    };
    this.array = [];
    for (var key in options.rules) this.array.push(options.rules[key]);
  }
  Rules.prototype = {
    add: function(key, rule) {
      this.array.unshift(rule);
    },
    keep: function(filter) {
      this._keep.unshift({
        filter,
        replacement: this.keepReplacement
      });
    },
    remove: function(filter) {
      this._remove.unshift({
        filter,
        replacement: function() {
          return "";
        }
      });
    },
    forNode: function(node) {
      if (node.isBlank) return this.blankRule;
      var rule;
      if (rule = findRule(this.array, node, this.options)) return rule;
      if (rule = findRule(this._keep, node, this.options)) return rule;
      if (rule = findRule(this._remove, node, this.options)) return rule;
      return this.defaultRule;
    },
    forEach: function(fn) {
      for (var i = 0; i < this.array.length; i++) fn(this.array[i], i);
    }
  };
  function findRule(rules2, node, options) {
    for (var i = 0; i < rules2.length; i++) {
      var rule = rules2[i];
      if (filterValue(rule, node, options)) return rule;
    }
    return void 0;
  }
  function filterValue(rule, node, options) {
    var filter = rule.filter;
    if (typeof filter === "string") {
      if (filter === node.nodeName.toLowerCase()) return true;
    } else if (Array.isArray(filter)) {
      if (filter.indexOf(node.nodeName.toLowerCase()) > -1) return true;
    } else if (typeof filter === "function") {
      if (filter.call(rule, node, options)) return true;
    } else {
      throw new TypeError("`filter` needs to be a string, array, or function");
    }
  }
  function collapseWhitespace(options) {
    var element = options.element;
    var isBlock2 = options.isBlock;
    var isVoid2 = options.isVoid;
    var isPre = options.isPre || function(node2) {
      return node2.nodeName === "PRE";
    };
    if (!element.firstChild || isPre(element)) return;
    var prevText = null;
    var keepLeadingWs = false;
    var prev = null;
    var node = next(prev, element, isPre);
    while (node !== element) {
      if (node.nodeType === 3 || node.nodeType === 4) {
        var text = node.data.replace(/[ \r\n\t]+/g, " ");
        if ((!prevText || / $/.test(prevText.data)) && !keepLeadingWs && text[0] === " ") {
          text = text.substr(1);
        }
        if (!text) {
          node = remove(node);
          continue;
        }
        node.data = text;
        prevText = node;
      } else if (node.nodeType === 1) {
        if (isBlock2(node) || node.nodeName === "BR") {
          if (prevText) {
            prevText.data = prevText.data.replace(/ $/, "");
          }
          prevText = null;
          keepLeadingWs = false;
        } else if (isVoid2(node) || isPre(node)) {
          prevText = null;
          keepLeadingWs = true;
        } else if (prevText) {
          keepLeadingWs = false;
        }
      } else {
        node = remove(node);
        continue;
      }
      var nextNode = next(prev, node, isPre);
      prev = node;
      node = nextNode;
    }
    if (prevText) {
      prevText.data = prevText.data.replace(/ $/, "");
      if (!prevText.data) {
        remove(prevText);
      }
    }
  }
  function remove(node) {
    var next2 = node.nextSibling || node.parentNode;
    node.parentNode.removeChild(node);
    return next2;
  }
  function next(prev, current, isPre) {
    if (prev && prev.parentNode === current || isPre(current)) {
      return current.nextSibling || current.parentNode;
    }
    return current.firstChild || current.nextSibling || current.parentNode;
  }
  var root = typeof window !== "undefined" ? window : {};
  function canParseHTMLNatively() {
    var Parser = root.DOMParser;
    var canParse = false;
    try {
      if (new Parser().parseFromString("", "text/html")) {
        canParse = true;
      }
    } catch (e) {
    }
    return canParse;
  }
  function createHTMLParser() {
    var Parser = function() {
    };
    {
      if (shouldUseActiveX()) {
        Parser.prototype.parseFromString = function(string) {
          var doc = new window.ActiveXObject("htmlfile");
          doc.designMode = "on";
          doc.open();
          doc.write(string);
          doc.close();
          return doc;
        };
      } else {
        Parser.prototype.parseFromString = function(string) {
          var doc = document.implementation.createHTMLDocument("");
          doc.open();
          doc.write(string);
          doc.close();
          return doc;
        };
      }
    }
    return Parser;
  }
  function shouldUseActiveX() {
    var useActiveX = false;
    try {
      document.implementation.createHTMLDocument("").open();
    } catch (e) {
      if (root.ActiveXObject) useActiveX = true;
    }
    return useActiveX;
  }
  var HTMLParser = canParseHTMLNatively() ? root.DOMParser : createHTMLParser();
  function RootNode(input, options) {
    var root2;
    if (typeof input === "string") {
      var doc = htmlParser().parseFromString(
        // DOM parsers arrange elements in the <head> and <body>.
        // Wrapping in a custom element ensures elements are reliably arranged in
        // a single element.
        '<x-turndown id="turndown-root">' + input + "</x-turndown>",
        "text/html"
      );
      root2 = doc.getElementById("turndown-root");
    } else {
      root2 = input.cloneNode(true);
    }
    collapseWhitespace({
      element: root2,
      isBlock,
      isVoid,
      isPre: options.preformattedCode ? isPreOrCode : null
    });
    return root2;
  }
  var _htmlParser;
  function htmlParser() {
    _htmlParser = _htmlParser || new HTMLParser();
    return _htmlParser;
  }
  function isPreOrCode(node) {
    return node.nodeName === "PRE" || node.nodeName === "CODE";
  }
  function Node(node, options) {
    node.isBlock = isBlock(node);
    node.isCode = node.nodeName === "CODE" || node.parentNode.isCode;
    node.isBlank = isBlank(node);
    node.flankingWhitespace = flankingWhitespace(node, options);
    return node;
  }
  function isBlank(node) {
    return !isVoid(node) && !isMeaningfulWhenBlank(node) && /^\s*$/i.test(node.textContent) && !hasVoid(node) && !hasMeaningfulWhenBlank(node);
  }
  function flankingWhitespace(node, options) {
    if (node.isBlock || options.preformattedCode && node.isCode) {
      return { leading: "", trailing: "" };
    }
    var edges = edgeWhitespace(node.textContent);
    if (edges.leadingAscii && isFlankedByWhitespace("left", node, options)) {
      edges.leading = edges.leadingNonAscii;
    }
    if (edges.trailingAscii && isFlankedByWhitespace("right", node, options)) {
      edges.trailing = edges.trailingNonAscii;
    }
    return { leading: edges.leading, trailing: edges.trailing };
  }
  function edgeWhitespace(string) {
    var m = string.match(/^(([ \t\r\n]*)(\s*))(?:(?=\S)[\s\S]*\S)?((\s*?)([ \t\r\n]*))$/);
    return {
      leading: m[1],
      // whole string for whitespace-only strings
      leadingAscii: m[2],
      leadingNonAscii: m[3],
      trailing: m[4],
      // empty for whitespace-only strings
      trailingNonAscii: m[5],
      trailingAscii: m[6]
    };
  }
  function isFlankedByWhitespace(side, node, options) {
    var sibling;
    var regExp;
    var isFlanked;
    if (side === "left") {
      sibling = node.previousSibling;
      regExp = / $/;
    } else {
      sibling = node.nextSibling;
      regExp = /^ /;
    }
    if (sibling) {
      if (sibling.nodeType === 3) {
        isFlanked = regExp.test(sibling.nodeValue);
      } else if (options.preformattedCode && sibling.nodeName === "CODE") {
        isFlanked = false;
      } else if (sibling.nodeType === 1 && !isBlock(sibling)) {
        isFlanked = regExp.test(sibling.textContent);
      }
    }
    return isFlanked;
  }
  var reduce = Array.prototype.reduce;
  var escapes = [
    [/\\/g, "\\\\"],
    [/\*/g, "\\*"],
    [/^-/g, "\\-"],
    [/^\+ /g, "\\+ "],
    [/^(=+)/g, "\\$1"],
    [/^(#{1,6}) /g, "\\$1 "],
    [/`/g, "\\`"],
    [/^~~~/g, "\\~~~"],
    [/\[/g, "\\["],
    [/\]/g, "\\]"],
    [/^>/g, "\\>"],
    [/_/g, "\\_"],
    [/^(\d+)\. /g, "$1\\. "]
  ];
  function TurndownService(options) {
    if (!(this instanceof TurndownService)) return new TurndownService(options);
    var defaults = {
      rules,
      headingStyle: "setext",
      hr: "* * *",
      bulletListMarker: "*",
      codeBlockStyle: "indented",
      fence: "```",
      emDelimiter: "_",
      strongDelimiter: "**",
      linkStyle: "inlined",
      linkReferenceStyle: "full",
      br: "  ",
      preformattedCode: false,
      blankReplacement: function(content, node) {
        return node.isBlock ? "\n\n" : "";
      },
      keepReplacement: function(content, node) {
        return node.isBlock ? "\n\n" + node.outerHTML + "\n\n" : node.outerHTML;
      },
      defaultReplacement: function(content, node) {
        return node.isBlock ? "\n\n" + content + "\n\n" : content;
      }
    };
    this.options = extend({}, defaults, options);
    this.rules = new Rules(this.options);
  }
  TurndownService.prototype = {
    /**
     * The entry point for converting a string or DOM node to Markdown
     * @public
     * @param {String|HTMLElement} input The string or DOM node to convert
     * @returns A Markdown representation of the input
     * @type String
     */
    turndown: function(input) {
      if (!canConvert(input)) {
        throw new TypeError(
          input + " is not a string, or an element/document/fragment node."
        );
      }
      if (input === "") return "";
      var output = process.call(this, new RootNode(input, this.options));
      return postProcess.call(this, output);
    },
    /**
     * Add one or more plugins
     * @public
     * @param {Function|Array} plugin The plugin or array of plugins to add
     * @returns The Turndown instance for chaining
     * @type Object
     */
    use: function(plugin) {
      if (Array.isArray(plugin)) {
        for (var i = 0; i < plugin.length; i++) this.use(plugin[i]);
      } else if (typeof plugin === "function") {
        plugin(this);
      } else {
        throw new TypeError("plugin must be a Function or an Array of Functions");
      }
      return this;
    },
    /**
     * Adds a rule
     * @public
     * @param {String} key The unique key of the rule
     * @param {Object} rule The rule
     * @returns The Turndown instance for chaining
     * @type Object
     */
    addRule: function(key, rule) {
      this.rules.add(key, rule);
      return this;
    },
    /**
     * Keep a node (as HTML) that matches the filter
     * @public
     * @param {String|Array|Function} filter The unique key of the rule
     * @returns The Turndown instance for chaining
     * @type Object
     */
    keep: function(filter) {
      this.rules.keep(filter);
      return this;
    },
    /**
     * Remove a node that matches the filter
     * @public
     * @param {String|Array|Function} filter The unique key of the rule
     * @returns The Turndown instance for chaining
     * @type Object
     */
    remove: function(filter) {
      this.rules.remove(filter);
      return this;
    },
    /**
     * Escapes Markdown syntax
     * @public
     * @param {String} string The string to escape
     * @returns A string with Markdown syntax escaped
     * @type String
     */
    escape: function(string) {
      return escapes.reduce(function(accumulator, escape) {
        return accumulator.replace(escape[0], escape[1]);
      }, string);
    }
  };
  function process(parentNode) {
    var self = this;
    return reduce.call(parentNode.childNodes, function(output, node) {
      node = new Node(node, self.options);
      var replacement = "";
      if (node.nodeType === 3) {
        replacement = node.isCode ? node.nodeValue : self.escape(node.nodeValue);
      } else if (node.nodeType === 1) {
        replacement = replacementForNode.call(self, node);
      }
      return join(output, replacement);
    }, "");
  }
  function postProcess(output) {
    var self = this;
    this.rules.forEach(function(rule) {
      if (typeof rule.append === "function") {
        output = join(output, rule.append(self.options));
      }
    });
    return output.replace(/^[\t\r\n]+/, "").replace(/[\t\r\n\s]+$/, "");
  }
  function replacementForNode(node) {
    var rule = this.rules.forNode(node);
    var content = process.call(this, node);
    var whitespace = node.flankingWhitespace;
    if (whitespace.leading || whitespace.trailing) content = content.trim();
    return whitespace.leading + rule.replacement(content, node, this.options) + whitespace.trailing;
  }
  function join(output, replacement) {
    var s1 = trimTrailingNewlines(output);
    var s2 = trimLeadingNewlines(replacement);
    var nls = Math.max(output.length - s1.length, replacement.length - s2.length);
    var separator = "\n\n".substring(0, nls);
    return s1 + separator + s2;
  }
  function canConvert(input) {
    return input != null && (typeof input === "string" || input.nodeType && (input.nodeType === 1 || input.nodeType === 9 || input.nodeType === 11));
  }
  var Readability = { exports: {} };
  var hasRequiredReadability$1;
  function requireReadability$1() {
    if (hasRequiredReadability$1) return Readability.exports;
    hasRequiredReadability$1 = 1;
    (function(module) {
      function Readability2(doc, options) {
        if (options && options.documentElement) {
          doc = options;
          options = arguments[2];
        } else if (!doc || !doc.documentElement) {
          throw new Error(
            "First argument to Readability constructor should be a document object."
          );
        }
        options = options || {};
        this._doc = doc;
        this._docJSDOMParser = this._doc.firstChild.__JSDOMParser__;
        this._articleTitle = null;
        this._articleByline = null;
        this._articleDir = null;
        this._articleSiteName = null;
        this._attempts = [];
        this._metadata = {};
        this._debug = !!options.debug;
        this._maxElemsToParse = options.maxElemsToParse || this.DEFAULT_MAX_ELEMS_TO_PARSE;
        this._nbTopCandidates = options.nbTopCandidates || this.DEFAULT_N_TOP_CANDIDATES;
        this._charThreshold = options.charThreshold || this.DEFAULT_CHAR_THRESHOLD;
        this._classesToPreserve = this.CLASSES_TO_PRESERVE.concat(
          options.classesToPreserve || []
        );
        this._keepClasses = !!options.keepClasses;
        this._serializer = options.serializer || function(el) {
          return el.innerHTML;
        };
        this._disableJSONLD = !!options.disableJSONLD;
        this._allowedVideoRegex = options.allowedVideoRegex || this.REGEXPS.videos;
        this._linkDensityModifier = options.linkDensityModifier || 0;
        this._flags = this.FLAG_STRIP_UNLIKELYS | this.FLAG_WEIGHT_CLASSES | this.FLAG_CLEAN_CONDITIONALLY;
        if (this._debug) {
          let logNode = function(node) {
            if (node.nodeType == node.TEXT_NODE) {
              return `${node.nodeName} ("${node.textContent}")`;
            }
            let attrPairs = Array.from(node.attributes || [], function(attr) {
              return `${attr.name}="${attr.value}"`;
            }).join(" ");
            return `<${node.localName} ${attrPairs}>`;
          };
          this.log = function() {
            if (typeof console !== "undefined") {
              let args = Array.from(arguments, (arg) => {
                if (arg && arg.nodeType == this.ELEMENT_NODE) {
                  return logNode(arg);
                }
                return arg;
              });
              args.unshift("Reader: (Readability)");
              console.log(...args);
            } else if (typeof dump !== "undefined") {
              var msg = Array.prototype.map.call(arguments, function(x) {
                return x && x.nodeName ? logNode(x) : x;
              }).join(" ");
              dump("Reader: (Readability) " + msg + "\n");
            }
          };
        } else {
          this.log = function() {
          };
        }
      }
      Readability2.prototype = {
        FLAG_STRIP_UNLIKELYS: 1,
        FLAG_WEIGHT_CLASSES: 2,
        FLAG_CLEAN_CONDITIONALLY: 4,
        // https://developer.mozilla.org/en-US/docs/Web/API/Node/nodeType
        ELEMENT_NODE: 1,
        TEXT_NODE: 3,
        // Max number of nodes supported by this parser. Default: 0 (no limit)
        DEFAULT_MAX_ELEMS_TO_PARSE: 0,
        // The number of top candidates to consider when analysing how
        // tight the competition is among candidates.
        DEFAULT_N_TOP_CANDIDATES: 5,
        // Element tags to score by default.
        DEFAULT_TAGS_TO_SCORE: "section,h2,h3,h4,h5,h6,p,td,pre".toUpperCase().split(","),
        // The default number of chars an article must have in order to return a result
        DEFAULT_CHAR_THRESHOLD: 500,
        // All of the regular expressions in use within readability.
        // Defined up here so we don't instantiate them repeatedly in loops.
        REGEXPS: {
          // NOTE: These two regular expressions are duplicated in
          // Readability-readerable.js. Please keep both copies in sync.
          unlikelyCandidates: /-ad-|ai2html|banner|breadcrumbs|combx|comment|community|cover-wrap|disqus|extra|footer|gdpr|header|legends|menu|related|remark|replies|rss|shoutbox|sidebar|skyscraper|social|sponsor|supplemental|ad-break|agegate|pagination|pager|popup|yom-remote/i,
          okMaybeItsACandidate: /and|article|body|column|content|main|shadow/i,
          positive: /article|body|content|entry|hentry|h-entry|main|page|pagination|post|text|blog|story/i,
          negative: /-ad-|hidden|^hid$| hid$| hid |^hid |banner|combx|comment|com-|contact|footer|gdpr|masthead|media|meta|outbrain|promo|related|scroll|share|shoutbox|sidebar|skyscraper|sponsor|shopping|tags|widget/i,
          extraneous: /print|archive|comment|discuss|e[\-]?mail|share|reply|all|login|sign|single|utility/i,
          byline: /byline|author|dateline|writtenby|p-author/i,
          replaceFonts: /<(\/?)font[^>]*>/gi,
          normalize: /\s{2,}/g,
          videos: /\/\/(www\.)?((dailymotion|youtube|youtube-nocookie|player\.vimeo|v\.qq)\.com|(archive|upload\.wikimedia)\.org|player\.twitch\.tv)/i,
          shareElements: /(\b|_)(share|sharedaddy)(\b|_)/i,
          nextLink: /(next|weiter|continue|>([^\|]|$)|»([^\|]|$))/i,
          prevLink: /(prev|earl|old|new|<|«)/i,
          tokenize: /\W+/g,
          whitespace: /^\s*$/,
          hasContent: /\S$/,
          hashUrl: /^#.+/,
          srcsetUrl: /(\S+)(\s+[\d.]+[xw])?(\s*(?:,|$))/g,
          b64DataUrl: /^data:\s*([^\s;,]+)\s*;\s*base64\s*,/i,
          // Commas as used in Latin, Sindhi, Chinese and various other scripts.
          // see: https://en.wikipedia.org/wiki/Comma#Comma_variants
          commas: /\u002C|\u060C|\uFE50|\uFE10|\uFE11|\u2E41|\u2E34|\u2E32|\uFF0C/g,
          // See: https://schema.org/Article
          jsonLdArticleTypes: /^Article|AdvertiserContentArticle|NewsArticle|AnalysisNewsArticle|AskPublicNewsArticle|BackgroundNewsArticle|OpinionNewsArticle|ReportageNewsArticle|ReviewNewsArticle|Report|SatiricalArticle|ScholarlyArticle|MedicalScholarlyArticle|SocialMediaPosting|BlogPosting|LiveBlogPosting|DiscussionForumPosting|TechArticle|APIReference$/,
          // used to see if a node's content matches words commonly used for ad blocks or loading indicators
          adWords: /^(ad(vertising|vertisement)?|pub(licité)?|werb(ung)?|广告|Реклама|Anuncio)$/iu,
          loadingWords: /^((loading|正在加载|Загрузка|chargement|cargando)(…|\.\.\.)?)$/iu
        },
        UNLIKELY_ROLES: [
          "menu",
          "menubar",
          "complementary",
          "navigation",
          "alert",
          "alertdialog",
          "dialog"
        ],
        DIV_TO_P_ELEMS: /* @__PURE__ */ new Set([
          "BLOCKQUOTE",
          "DL",
          "DIV",
          "IMG",
          "OL",
          "P",
          "PRE",
          "TABLE",
          "UL"
        ]),
        ALTER_TO_DIV_EXCEPTIONS: ["DIV", "ARTICLE", "SECTION", "P", "OL", "UL"],
        PRESENTATIONAL_ATTRIBUTES: [
          "align",
          "background",
          "bgcolor",
          "border",
          "cellpadding",
          "cellspacing",
          "frame",
          "hspace",
          "rules",
          "style",
          "valign",
          "vspace"
        ],
        DEPRECATED_SIZE_ATTRIBUTE_ELEMS: ["TABLE", "TH", "TD", "HR", "PRE"],
        // The commented out elements qualify as phrasing content but tend to be
        // removed by readability when put into paragraphs, so we ignore them here.
        PHRASING_ELEMS: [
          // "CANVAS", "IFRAME", "SVG", "VIDEO",
          "ABBR",
          "AUDIO",
          "B",
          "BDO",
          "BR",
          "BUTTON",
          "CITE",
          "CODE",
          "DATA",
          "DATALIST",
          "DFN",
          "EM",
          "EMBED",
          "I",
          "IMG",
          "INPUT",
          "KBD",
          "LABEL",
          "MARK",
          "MATH",
          "METER",
          "NOSCRIPT",
          "OBJECT",
          "OUTPUT",
          "PROGRESS",
          "Q",
          "RUBY",
          "SAMP",
          "SCRIPT",
          "SELECT",
          "SMALL",
          "SPAN",
          "STRONG",
          "SUB",
          "SUP",
          "TEXTAREA",
          "TIME",
          "VAR",
          "WBR"
        ],
        // These are the classes that readability sets itself.
        CLASSES_TO_PRESERVE: ["page"],
        // These are the list of HTML entities that need to be escaped.
        HTML_ESCAPE_MAP: {
          lt: "<",
          gt: ">",
          amp: "&",
          quot: '"',
          apos: "'"
        },
        /**
         * Run any post-process modifications to article content as necessary.
         *
         * @param Element
         * @return void
         **/
        _postProcessContent(articleContent) {
          this._fixRelativeUris(articleContent);
          this._simplifyNestedElements(articleContent);
          if (!this._keepClasses) {
            this._cleanClasses(articleContent);
          }
        },
        /**
         * Iterates over a NodeList, calls `filterFn` for each node and removes node
         * if function returned `true`.
         *
         * If function is not passed, removes all the nodes in node list.
         *
         * @param NodeList nodeList The nodes to operate on
         * @param Function filterFn the function to use as a filter
         * @return void
         */
        _removeNodes(nodeList, filterFn) {
          if (this._docJSDOMParser && nodeList._isLiveNodeList) {
            throw new Error("Do not pass live node lists to _removeNodes");
          }
          for (var i = nodeList.length - 1; i >= 0; i--) {
            var node = nodeList[i];
            var parentNode = node.parentNode;
            if (parentNode) {
              if (!filterFn || filterFn.call(this, node, i, nodeList)) {
                parentNode.removeChild(node);
              }
            }
          }
        },
        /**
         * Iterates over a NodeList, and calls _setNodeTag for each node.
         *
         * @param NodeList nodeList The nodes to operate on
         * @param String newTagName the new tag name to use
         * @return void
         */
        _replaceNodeTags(nodeList, newTagName) {
          if (this._docJSDOMParser && nodeList._isLiveNodeList) {
            throw new Error("Do not pass live node lists to _replaceNodeTags");
          }
          for (const node of nodeList) {
            this._setNodeTag(node, newTagName);
          }
        },
        /**
         * Iterate over a NodeList, which doesn't natively fully implement the Array
         * interface.
         *
         * For convenience, the current object context is applied to the provided
         * iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return void
         */
        _forEachNode(nodeList, fn) {
          Array.prototype.forEach.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, and return the first node that passes
         * the supplied test function
         *
         * For convenience, the current object context is applied to the provided
         * test function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The test function.
         * @return void
         */
        _findNode(nodeList, fn) {
          return Array.prototype.find.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, return true if any of the provided iterate
         * function calls returns true, false otherwise.
         *
         * For convenience, the current object context is applied to the
         * provided iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return Boolean
         */
        _someNode(nodeList, fn) {
          return Array.prototype.some.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, return true if all of the provided iterate
         * function calls return true, false otherwise.
         *
         * For convenience, the current object context is applied to the
         * provided iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return Boolean
         */
        _everyNode(nodeList, fn) {
          return Array.prototype.every.call(nodeList, fn, this);
        },
        _getAllNodesWithTag(node, tagNames) {
          if (node.querySelectorAll) {
            return node.querySelectorAll(tagNames.join(","));
          }
          return [].concat.apply(
            [],
            tagNames.map(function(tag) {
              var collection = node.getElementsByTagName(tag);
              return Array.isArray(collection) ? collection : Array.from(collection);
            })
          );
        },
        /**
         * Removes the class="" attribute from every element in the given
         * subtree, except those that match CLASSES_TO_PRESERVE and
         * the classesToPreserve array from the options object.
         *
         * @param Element
         * @return void
         */
        _cleanClasses(node) {
          var classesToPreserve = this._classesToPreserve;
          var className = (node.getAttribute("class") || "").split(/\s+/).filter((cls) => classesToPreserve.includes(cls)).join(" ");
          if (className) {
            node.setAttribute("class", className);
          } else {
            node.removeAttribute("class");
          }
          for (node = node.firstElementChild; node; node = node.nextElementSibling) {
            this._cleanClasses(node);
          }
        },
        /**
         * Tests whether a string is a URL or not.
         *
         * @param {string} str The string to test
         * @return {boolean} true if str is a URL, false if not
         */
        _isUrl(str) {
          try {
            new URL(str);
            return true;
          } catch {
            return false;
          }
        },
        /**
         * Converts each <a> and <img> uri in the given element to an absolute URI,
         * ignoring #ref URIs.
         *
         * @param Element
         * @return void
         */
        _fixRelativeUris(articleContent) {
          var baseURI = this._doc.baseURI;
          var documentURI = this._doc.documentURI;
          function toAbsoluteURI(uri) {
            if (baseURI == documentURI && uri.charAt(0) == "#") {
              return uri;
            }
            try {
              return new URL(uri, baseURI).href;
            } catch (ex) {
            }
            return uri;
          }
          var links = this._getAllNodesWithTag(articleContent, ["a"]);
          this._forEachNode(links, function(link) {
            var href = link.getAttribute("href");
            if (href) {
              if (href.indexOf("javascript:") === 0) {
                if (link.childNodes.length === 1 && link.childNodes[0].nodeType === this.TEXT_NODE) {
                  var text = this._doc.createTextNode(link.textContent);
                  link.parentNode.replaceChild(text, link);
                } else {
                  var container = this._doc.createElement("span");
                  while (link.firstChild) {
                    container.appendChild(link.firstChild);
                  }
                  link.parentNode.replaceChild(container, link);
                }
              } else {
                link.setAttribute("href", toAbsoluteURI(href));
              }
            }
          });
          var medias = this._getAllNodesWithTag(articleContent, [
            "img",
            "picture",
            "figure",
            "video",
            "audio",
            "source"
          ]);
          this._forEachNode(medias, function(media) {
            var src = media.getAttribute("src");
            var poster = media.getAttribute("poster");
            var srcset = media.getAttribute("srcset");
            if (src) {
              media.setAttribute("src", toAbsoluteURI(src));
            }
            if (poster) {
              media.setAttribute("poster", toAbsoluteURI(poster));
            }
            if (srcset) {
              var newSrcset = srcset.replace(
                this.REGEXPS.srcsetUrl,
                function(_, p1, p2, p3) {
                  return toAbsoluteURI(p1) + (p2 || "") + p3;
                }
              );
              media.setAttribute("srcset", newSrcset);
            }
          });
        },
        _simplifyNestedElements(articleContent) {
          var node = articleContent;
          while (node) {
            if (node.parentNode && ["DIV", "SECTION"].includes(node.tagName) && !(node.id && node.id.startsWith("readability"))) {
              if (this._isElementWithoutContent(node)) {
                node = this._removeAndGetNext(node);
                continue;
              } else if (this._hasSingleTagInsideElement(node, "DIV") || this._hasSingleTagInsideElement(node, "SECTION")) {
                var child = node.children[0];
                for (var i = 0; i < node.attributes.length; i++) {
                  child.setAttributeNode(node.attributes[i].cloneNode());
                }
                node.parentNode.replaceChild(child, node);
                node = child;
                continue;
              }
            }
            node = this._getNextNode(node);
          }
        },
        /**
         * Get the article title as an H1.
         *
         * @return string
         **/
        _getArticleTitle() {
          var doc = this._doc;
          var curTitle = "";
          var origTitle = "";
          try {
            curTitle = origTitle = doc.title.trim();
            if (typeof curTitle !== "string") {
              curTitle = origTitle = this._getInnerText(
                doc.getElementsByTagName("title")[0]
              );
            }
          } catch (e) {
          }
          var titleHadHierarchicalSeparators = false;
          function wordCount(str) {
            return str.split(/\s+/).length;
          }
          if (/ [\|\-\\\/>»] /.test(curTitle)) {
            titleHadHierarchicalSeparators = / [\\\/>»] /.test(curTitle);
            let allSeparators = Array.from(origTitle.matchAll(/ [\|\-\\\/>»] /gi));
            curTitle = origTitle.substring(0, allSeparators.pop().index);
            if (wordCount(curTitle) < 3) {
              curTitle = origTitle.replace(/^[^\|\-\\\/>»]*[\|\-\\\/>»]/gi, "");
            }
          } else if (curTitle.includes(": ")) {
            var headings = this._getAllNodesWithTag(doc, ["h1", "h2"]);
            var trimmedTitle = curTitle.trim();
            var match = this._someNode(headings, function(heading) {
              return heading.textContent.trim() === trimmedTitle;
            });
            if (!match) {
              curTitle = origTitle.substring(origTitle.lastIndexOf(":") + 1);
              if (wordCount(curTitle) < 3) {
                curTitle = origTitle.substring(origTitle.indexOf(":") + 1);
              } else if (wordCount(origTitle.substr(0, origTitle.indexOf(":"))) > 5) {
                curTitle = origTitle;
              }
            }
          } else if (curTitle.length > 150 || curTitle.length < 15) {
            var hOnes = doc.getElementsByTagName("h1");
            if (hOnes.length === 1) {
              curTitle = this._getInnerText(hOnes[0]);
            }
          }
          curTitle = curTitle.trim().replace(this.REGEXPS.normalize, " ");
          var curTitleWordCount = wordCount(curTitle);
          if (curTitleWordCount <= 4 && (!titleHadHierarchicalSeparators || curTitleWordCount != wordCount(origTitle.replace(/[\|\-\\\/>»]+/g, "")) - 1)) {
            curTitle = origTitle;
          }
          return curTitle;
        },
        /**
         * Prepare the HTML document for readability to scrape it.
         * This includes things like stripping javascript, CSS, and handling terrible markup.
         *
         * @return void
         **/
        _prepDocument() {
          var doc = this._doc;
          this._removeNodes(this._getAllNodesWithTag(doc, ["style"]));
          if (doc.body) {
            this._replaceBrs(doc.body);
          }
          this._replaceNodeTags(this._getAllNodesWithTag(doc, ["font"]), "SPAN");
        },
        /**
         * Finds the next node, starting from the given node, and ignoring
         * whitespace in between. If the given node is an element, the same node is
         * returned.
         */
        _nextNode(node) {
          var next2 = node;
          while (next2 && next2.nodeType != this.ELEMENT_NODE && this.REGEXPS.whitespace.test(next2.textContent)) {
            next2 = next2.nextSibling;
          }
          return next2;
        },
        /**
         * Replaces 2 or more successive <br> elements with a single <p>.
         * Whitespace between <br> elements are ignored. For example:
         *   <div>foo<br>bar<br> <br><br>abc</div>
         * will become:
         *   <div>foo<br>bar<p>abc</p></div>
         */
        _replaceBrs(elem) {
          this._forEachNode(this._getAllNodesWithTag(elem, ["br"]), function(br) {
            var next2 = br.nextSibling;
            var replaced = false;
            while ((next2 = this._nextNode(next2)) && next2.tagName == "BR") {
              replaced = true;
              var brSibling = next2.nextSibling;
              next2.remove();
              next2 = brSibling;
            }
            if (replaced) {
              var p = this._doc.createElement("p");
              br.parentNode.replaceChild(p, br);
              next2 = p.nextSibling;
              while (next2) {
                if (next2.tagName == "BR") {
                  var nextElem = this._nextNode(next2.nextSibling);
                  if (nextElem && nextElem.tagName == "BR") {
                    break;
                  }
                }
                if (!this._isPhrasingContent(next2)) {
                  break;
                }
                var sibling = next2.nextSibling;
                p.appendChild(next2);
                next2 = sibling;
              }
              while (p.lastChild && this._isWhitespace(p.lastChild)) {
                p.lastChild.remove();
              }
              if (p.parentNode.tagName === "P") {
                this._setNodeTag(p.parentNode, "DIV");
              }
            }
          });
        },
        _setNodeTag(node, tag) {
          this.log("_setNodeTag", node, tag);
          if (this._docJSDOMParser) {
            node.localName = tag.toLowerCase();
            node.tagName = tag.toUpperCase();
            return node;
          }
          var replacement = node.ownerDocument.createElement(tag);
          while (node.firstChild) {
            replacement.appendChild(node.firstChild);
          }
          node.parentNode.replaceChild(replacement, node);
          if (node.readability) {
            replacement.readability = node.readability;
          }
          for (var i = 0; i < node.attributes.length; i++) {
            replacement.setAttributeNode(node.attributes[i].cloneNode());
          }
          return replacement;
        },
        /**
         * Prepare the article node for display. Clean out any inline styles,
         * iframes, forms, strip extraneous <p> tags, etc.
         *
         * @param Element
         * @return void
         **/
        _prepArticle(articleContent) {
          this._cleanStyles(articleContent);
          this._markDataTables(articleContent);
          this._fixLazyImages(articleContent);
          this._cleanConditionally(articleContent, "form");
          this._cleanConditionally(articleContent, "fieldset");
          this._clean(articleContent, "object");
          this._clean(articleContent, "embed");
          this._clean(articleContent, "footer");
          this._clean(articleContent, "link");
          this._clean(articleContent, "aside");
          var shareElementThreshold = this.DEFAULT_CHAR_THRESHOLD;
          this._forEachNode(articleContent.children, function(topCandidate) {
            this._cleanMatchedNodes(topCandidate, function(node, matchString) {
              return this.REGEXPS.shareElements.test(matchString) && node.textContent.length < shareElementThreshold;
            });
          });
          this._clean(articleContent, "iframe");
          this._clean(articleContent, "input");
          this._clean(articleContent, "textarea");
          this._clean(articleContent, "select");
          this._clean(articleContent, "button");
          this._cleanHeaders(articleContent);
          this._cleanConditionally(articleContent, "table");
          this._cleanConditionally(articleContent, "ul");
          this._cleanConditionally(articleContent, "div");
          this._replaceNodeTags(
            this._getAllNodesWithTag(articleContent, ["h1"]),
            "h2"
          );
          this._removeNodes(
            this._getAllNodesWithTag(articleContent, ["p"]),
            function(paragraph) {
              var contentElementCount = this._getAllNodesWithTag(paragraph, [
                "img",
                "embed",
                "object",
                "iframe"
              ]).length;
              return contentElementCount === 0 && !this._getInnerText(paragraph, false);
            }
          );
          this._forEachNode(
            this._getAllNodesWithTag(articleContent, ["br"]),
            function(br) {
              var next2 = this._nextNode(br.nextSibling);
              if (next2 && next2.tagName == "P") {
                br.remove();
              }
            }
          );
          this._forEachNode(
            this._getAllNodesWithTag(articleContent, ["table"]),
            function(table) {
              var tbody = this._hasSingleTagInsideElement(table, "TBODY") ? table.firstElementChild : table;
              if (this._hasSingleTagInsideElement(tbody, "TR")) {
                var row = tbody.firstElementChild;
                if (this._hasSingleTagInsideElement(row, "TD")) {
                  var cell = row.firstElementChild;
                  cell = this._setNodeTag(
                    cell,
                    this._everyNode(cell.childNodes, this._isPhrasingContent) ? "P" : "DIV"
                  );
                  table.parentNode.replaceChild(cell, table);
                }
              }
            }
          );
        },
        /**
         * Initialize a node with the readability object. Also checks the
         * className/id for special names to add to its score.
         *
         * @param Element
         * @return void
         **/
        _initializeNode(node) {
          node.readability = { contentScore: 0 };
          switch (node.tagName) {
            case "DIV":
              node.readability.contentScore += 5;
              break;
            case "PRE":
            case "TD":
            case "BLOCKQUOTE":
              node.readability.contentScore += 3;
              break;
            case "ADDRESS":
            case "OL":
            case "UL":
            case "DL":
            case "DD":
            case "DT":
            case "LI":
            case "FORM":
              node.readability.contentScore -= 3;
              break;
            case "H1":
            case "H2":
            case "H3":
            case "H4":
            case "H5":
            case "H6":
            case "TH":
              node.readability.contentScore -= 5;
              break;
          }
          node.readability.contentScore += this._getClassWeight(node);
        },
        _removeAndGetNext(node) {
          var nextNode = this._getNextNode(node, true);
          node.remove();
          return nextNode;
        },
        /**
         * Traverse the DOM from node to node, starting at the node passed in.
         * Pass true for the second parameter to indicate this node itself
         * (and its kids) are going away, and we want the next node over.
         *
         * Calling this in a loop will traverse the DOM depth-first.
         *
         * @param {Element} node
         * @param {boolean} ignoreSelfAndKids
         * @return {Element}
         */
        _getNextNode(node, ignoreSelfAndKids) {
          if (!ignoreSelfAndKids && node.firstElementChild) {
            return node.firstElementChild;
          }
          if (node.nextElementSibling) {
            return node.nextElementSibling;
          }
          do {
            node = node.parentNode;
          } while (node && !node.nextElementSibling);
          return node && node.nextElementSibling;
        },
        // compares second text to first one
        // 1 = same text, 0 = completely different text
        // works the way that it splits both texts into words and then finds words that are unique in second text
        // the result is given by the lower length of unique parts
        _textSimilarity(textA, textB) {
          var tokensA = textA.toLowerCase().split(this.REGEXPS.tokenize).filter(Boolean);
          var tokensB = textB.toLowerCase().split(this.REGEXPS.tokenize).filter(Boolean);
          if (!tokensA.length || !tokensB.length) {
            return 0;
          }
          var uniqTokensB = tokensB.filter((token) => !tokensA.includes(token));
          var distanceB = uniqTokensB.join(" ").length / tokensB.join(" ").length;
          return 1 - distanceB;
        },
        /**
         * Checks whether an element node contains a valid byline
         *
         * @param node {Element}
         * @param matchString {string}
         * @return boolean
         */
        _isValidByline(node, matchString) {
          var rel = node.getAttribute("rel");
          var itemprop = node.getAttribute("itemprop");
          var bylineLength = node.textContent.trim().length;
          return (rel === "author" || itemprop && itemprop.includes("author") || this.REGEXPS.byline.test(matchString)) && !!bylineLength && bylineLength < 100;
        },
        _getNodeAncestors(node, maxDepth) {
          maxDepth = maxDepth || 0;
          var i = 0, ancestors = [];
          while (node.parentNode) {
            ancestors.push(node.parentNode);
            if (maxDepth && ++i === maxDepth) {
              break;
            }
            node = node.parentNode;
          }
          return ancestors;
        },
        /***
         * grabArticle - Using a variety of metrics (content score, classname, element types), find the content that is
         *         most likely to be the stuff a user wants to read. Then return it wrapped up in a div.
         *
         * @param page a document to run upon. Needs to be a full document, complete with body.
         * @return Element
         **/
        /* eslint-disable-next-line complexity */
        _grabArticle(page) {
          this.log("**** grabArticle ****");
          var doc = this._doc;
          var isPaging = page !== null;
          page = page ? page : this._doc.body;
          if (!page) {
            this.log("No body found in document. Abort.");
            return null;
          }
          var pageCacheHtml = page.innerHTML;
          while (true) {
            this.log("Starting grabArticle loop");
            var stripUnlikelyCandidates = this._flagIsActive(
              this.FLAG_STRIP_UNLIKELYS
            );
            var elementsToScore = [];
            var node = this._doc.documentElement;
            let shouldRemoveTitleHeader = true;
            while (node) {
              if (node.tagName === "HTML") {
                this._articleLang = node.getAttribute("lang");
              }
              var matchString = node.className + " " + node.id;
              if (!this._isProbablyVisible(node)) {
                this.log("Removing hidden node - " + matchString);
                node = this._removeAndGetNext(node);
                continue;
              }
              if (node.getAttribute("aria-modal") == "true" && node.getAttribute("role") == "dialog") {
                node = this._removeAndGetNext(node);
                continue;
              }
              if (!this._articleByline && !this._metadata.byline && this._isValidByline(node, matchString)) {
                var endOfSearchMarkerNode = this._getNextNode(node, true);
                var next2 = this._getNextNode(node);
                var itemPropNameNode = null;
                while (next2 && next2 != endOfSearchMarkerNode) {
                  var itemprop = next2.getAttribute("itemprop");
                  if (itemprop && itemprop.includes("name")) {
                    itemPropNameNode = next2;
                    break;
                  } else {
                    next2 = this._getNextNode(next2);
                  }
                }
                this._articleByline = (itemPropNameNode ?? node).textContent.trim();
                node = this._removeAndGetNext(node);
                continue;
              }
              if (shouldRemoveTitleHeader && this._headerDuplicatesTitle(node)) {
                this.log(
                  "Removing header: ",
                  node.textContent.trim(),
                  this._articleTitle.trim()
                );
                shouldRemoveTitleHeader = false;
                node = this._removeAndGetNext(node);
                continue;
              }
              if (stripUnlikelyCandidates) {
                if (this.REGEXPS.unlikelyCandidates.test(matchString) && !this.REGEXPS.okMaybeItsACandidate.test(matchString) && !this._hasAncestorTag(node, "table") && !this._hasAncestorTag(node, "code") && node.tagName !== "BODY" && node.tagName !== "A") {
                  this.log("Removing unlikely candidate - " + matchString);
                  node = this._removeAndGetNext(node);
                  continue;
                }
                if (this.UNLIKELY_ROLES.includes(node.getAttribute("role"))) {
                  this.log(
                    "Removing content with role " + node.getAttribute("role") + " - " + matchString
                  );
                  node = this._removeAndGetNext(node);
                  continue;
                }
              }
              if ((node.tagName === "DIV" || node.tagName === "SECTION" || node.tagName === "HEADER" || node.tagName === "H1" || node.tagName === "H2" || node.tagName === "H3" || node.tagName === "H4" || node.tagName === "H5" || node.tagName === "H6") && this._isElementWithoutContent(node)) {
                node = this._removeAndGetNext(node);
                continue;
              }
              if (this.DEFAULT_TAGS_TO_SCORE.includes(node.tagName)) {
                elementsToScore.push(node);
              }
              if (node.tagName === "DIV") {
                var p = null;
                var childNode = node.firstChild;
                while (childNode) {
                  var nextSibling = childNode.nextSibling;
                  if (this._isPhrasingContent(childNode)) {
                    if (p !== null) {
                      p.appendChild(childNode);
                    } else if (!this._isWhitespace(childNode)) {
                      p = doc.createElement("p");
                      node.replaceChild(p, childNode);
                      p.appendChild(childNode);
                    }
                  } else if (p !== null) {
                    while (p.lastChild && this._isWhitespace(p.lastChild)) {
                      p.lastChild.remove();
                    }
                    p = null;
                  }
                  childNode = nextSibling;
                }
                if (this._hasSingleTagInsideElement(node, "P") && this._getLinkDensity(node) < 0.25) {
                  var newNode = node.children[0];
                  node.parentNode.replaceChild(newNode, node);
                  node = newNode;
                  elementsToScore.push(node);
                } else if (!this._hasChildBlockElement(node)) {
                  node = this._setNodeTag(node, "P");
                  elementsToScore.push(node);
                }
              }
              node = this._getNextNode(node);
            }
            var candidates = [];
            this._forEachNode(elementsToScore, function(elementToScore) {
              if (!elementToScore.parentNode || typeof elementToScore.parentNode.tagName === "undefined") {
                return;
              }
              var innerText = this._getInnerText(elementToScore);
              if (innerText.length < 25) {
                return;
              }
              var ancestors2 = this._getNodeAncestors(elementToScore, 5);
              if (ancestors2.length === 0) {
                return;
              }
              var contentScore = 0;
              contentScore += 1;
              contentScore += innerText.split(this.REGEXPS.commas).length;
              contentScore += Math.min(Math.floor(innerText.length / 100), 3);
              this._forEachNode(ancestors2, function(ancestor, level) {
                if (!ancestor.tagName || !ancestor.parentNode || typeof ancestor.parentNode.tagName === "undefined") {
                  return;
                }
                if (typeof ancestor.readability === "undefined") {
                  this._initializeNode(ancestor);
                  candidates.push(ancestor);
                }
                if (level === 0) {
                  var scoreDivider = 1;
                } else if (level === 1) {
                  scoreDivider = 2;
                } else {
                  scoreDivider = level * 3;
                }
                ancestor.readability.contentScore += contentScore / scoreDivider;
              });
            });
            var topCandidates = [];
            for (var c = 0, cl = candidates.length; c < cl; c += 1) {
              var candidate = candidates[c];
              var candidateScore = candidate.readability.contentScore * (1 - this._getLinkDensity(candidate));
              candidate.readability.contentScore = candidateScore;
              this.log("Candidate:", candidate, "with score " + candidateScore);
              for (var t = 0; t < this._nbTopCandidates; t++) {
                var aTopCandidate = topCandidates[t];
                if (!aTopCandidate || candidateScore > aTopCandidate.readability.contentScore) {
                  topCandidates.splice(t, 0, candidate);
                  if (topCandidates.length > this._nbTopCandidates) {
                    topCandidates.pop();
                  }
                  break;
                }
              }
            }
            var topCandidate = topCandidates[0] || null;
            var neededToCreateTopCandidate = false;
            var parentOfTopCandidate;
            if (topCandidate === null || topCandidate.tagName === "BODY") {
              topCandidate = doc.createElement("DIV");
              neededToCreateTopCandidate = true;
              while (page.firstChild) {
                this.log("Moving child out:", page.firstChild);
                topCandidate.appendChild(page.firstChild);
              }
              page.appendChild(topCandidate);
              this._initializeNode(topCandidate);
            } else if (topCandidate) {
              var alternativeCandidateAncestors = [];
              for (var i = 1; i < topCandidates.length; i++) {
                if (topCandidates[i].readability.contentScore / topCandidate.readability.contentScore >= 0.75) {
                  alternativeCandidateAncestors.push(
                    this._getNodeAncestors(topCandidates[i])
                  );
                }
              }
              var MINIMUM_TOPCANDIDATES = 3;
              if (alternativeCandidateAncestors.length >= MINIMUM_TOPCANDIDATES) {
                parentOfTopCandidate = topCandidate.parentNode;
                while (parentOfTopCandidate.tagName !== "BODY") {
                  var listsContainingThisAncestor = 0;
                  for (var ancestorIndex = 0; ancestorIndex < alternativeCandidateAncestors.length && listsContainingThisAncestor < MINIMUM_TOPCANDIDATES; ancestorIndex++) {
                    listsContainingThisAncestor += Number(
                      alternativeCandidateAncestors[ancestorIndex].includes(
                        parentOfTopCandidate
                      )
                    );
                  }
                  if (listsContainingThisAncestor >= MINIMUM_TOPCANDIDATES) {
                    topCandidate = parentOfTopCandidate;
                    break;
                  }
                  parentOfTopCandidate = parentOfTopCandidate.parentNode;
                }
              }
              if (!topCandidate.readability) {
                this._initializeNode(topCandidate);
              }
              parentOfTopCandidate = topCandidate.parentNode;
              var lastScore = topCandidate.readability.contentScore;
              var scoreThreshold = lastScore / 3;
              while (parentOfTopCandidate.tagName !== "BODY") {
                if (!parentOfTopCandidate.readability) {
                  parentOfTopCandidate = parentOfTopCandidate.parentNode;
                  continue;
                }
                var parentScore = parentOfTopCandidate.readability.contentScore;
                if (parentScore < scoreThreshold) {
                  break;
                }
                if (parentScore > lastScore) {
                  topCandidate = parentOfTopCandidate;
                  break;
                }
                lastScore = parentOfTopCandidate.readability.contentScore;
                parentOfTopCandidate = parentOfTopCandidate.parentNode;
              }
              parentOfTopCandidate = topCandidate.parentNode;
              while (parentOfTopCandidate.tagName != "BODY" && parentOfTopCandidate.children.length == 1) {
                topCandidate = parentOfTopCandidate;
                parentOfTopCandidate = topCandidate.parentNode;
              }
              if (!topCandidate.readability) {
                this._initializeNode(topCandidate);
              }
            }
            var articleContent = doc.createElement("DIV");
            if (isPaging) {
              articleContent.id = "readability-content";
            }
            var siblingScoreThreshold = Math.max(
              10,
              topCandidate.readability.contentScore * 0.2
            );
            parentOfTopCandidate = topCandidate.parentNode;
            var siblings = parentOfTopCandidate.children;
            for (var s = 0, sl = siblings.length; s < sl; s++) {
              var sibling = siblings[s];
              var append = false;
              this.log(
                "Looking at sibling node:",
                sibling,
                sibling.readability ? "with score " + sibling.readability.contentScore : ""
              );
              this.log(
                "Sibling has score",
                sibling.readability ? sibling.readability.contentScore : "Unknown"
              );
              if (sibling === topCandidate) {
                append = true;
              } else {
                var contentBonus = 0;
                if (sibling.className === topCandidate.className && topCandidate.className !== "") {
                  contentBonus += topCandidate.readability.contentScore * 0.2;
                }
                if (sibling.readability && sibling.readability.contentScore + contentBonus >= siblingScoreThreshold) {
                  append = true;
                } else if (sibling.nodeName === "P") {
                  var linkDensity = this._getLinkDensity(sibling);
                  var nodeContent = this._getInnerText(sibling);
                  var nodeLength = nodeContent.length;
                  if (nodeLength > 80 && linkDensity < 0.25) {
                    append = true;
                  } else if (nodeLength < 80 && nodeLength > 0 && linkDensity === 0 && nodeContent.search(/\.( |$)/) !== -1) {
                    append = true;
                  }
                }
              }
              if (append) {
                this.log("Appending node:", sibling);
                if (!this.ALTER_TO_DIV_EXCEPTIONS.includes(sibling.nodeName)) {
                  this.log("Altering sibling:", sibling, "to div.");
                  sibling = this._setNodeTag(sibling, "DIV");
                }
                articleContent.appendChild(sibling);
                siblings = parentOfTopCandidate.children;
                s -= 1;
                sl -= 1;
              }
            }
            if (this._debug) {
              this.log("Article content pre-prep: " + articleContent.innerHTML);
            }
            this._prepArticle(articleContent);
            if (this._debug) {
              this.log("Article content post-prep: " + articleContent.innerHTML);
            }
            if (neededToCreateTopCandidate) {
              topCandidate.id = "readability-page-1";
              topCandidate.className = "page";
            } else {
              var div = doc.createElement("DIV");
              div.id = "readability-page-1";
              div.className = "page";
              while (articleContent.firstChild) {
                div.appendChild(articleContent.firstChild);
              }
              articleContent.appendChild(div);
            }
            if (this._debug) {
              this.log("Article content after paging: " + articleContent.innerHTML);
            }
            var parseSuccessful = true;
            var textLength = this._getInnerText(articleContent, true).length;
            if (textLength < this._charThreshold) {
              parseSuccessful = false;
              page.innerHTML = pageCacheHtml;
              this._attempts.push({
                articleContent,
                textLength
              });
              if (this._flagIsActive(this.FLAG_STRIP_UNLIKELYS)) {
                this._removeFlag(this.FLAG_STRIP_UNLIKELYS);
              } else if (this._flagIsActive(this.FLAG_WEIGHT_CLASSES)) {
                this._removeFlag(this.FLAG_WEIGHT_CLASSES);
              } else if (this._flagIsActive(this.FLAG_CLEAN_CONDITIONALLY)) {
                this._removeFlag(this.FLAG_CLEAN_CONDITIONALLY);
              } else {
                this._attempts.sort(function(a, b) {
                  return b.textLength - a.textLength;
                });
                if (!this._attempts[0].textLength) {
                  return null;
                }
                articleContent = this._attempts[0].articleContent;
                parseSuccessful = true;
              }
            }
            if (parseSuccessful) {
              var ancestors = [parentOfTopCandidate, topCandidate].concat(
                this._getNodeAncestors(parentOfTopCandidate)
              );
              this._someNode(ancestors, function(ancestor) {
                if (!ancestor.tagName) {
                  return false;
                }
                var articleDir = ancestor.getAttribute("dir");
                if (articleDir) {
                  this._articleDir = articleDir;
                  return true;
                }
                return false;
              });
              return articleContent;
            }
          }
        },
        /**
         * Converts some of the common HTML entities in string to their corresponding characters.
         *
         * @param str {string} - a string to unescape.
         * @return string without HTML entity.
         */
        _unescapeHtmlEntities(str) {
          if (!str) {
            return str;
          }
          var htmlEscapeMap = this.HTML_ESCAPE_MAP;
          return str.replace(/&(quot|amp|apos|lt|gt);/g, function(_, tag) {
            return htmlEscapeMap[tag];
          }).replace(/&#(?:x([0-9a-f]+)|([0-9]+));/gi, function(_, hex, numStr) {
            var num = parseInt(hex || numStr, hex ? 16 : 10);
            if (num == 0 || num > 1114111 || num >= 55296 && num <= 57343) {
              num = 65533;
            }
            return String.fromCodePoint(num);
          });
        },
        /**
         * Try to extract metadata from JSON-LD object.
         * For now, only Schema.org objects of type Article or its subtypes are supported.
         * @return Object with any metadata that could be extracted (possibly none)
         */
        _getJSONLD(doc) {
          var scripts = this._getAllNodesWithTag(doc, ["script"]);
          var metadata;
          this._forEachNode(scripts, function(jsonLdElement) {
            if (!metadata && jsonLdElement.getAttribute("type") === "application/ld+json") {
              try {
                var content = jsonLdElement.textContent.replace(
                  /^\s*<!\[CDATA\[|\]\]>\s*$/g,
                  ""
                );
                var parsed = JSON.parse(content);
                if (Array.isArray(parsed)) {
                  parsed = parsed.find((it) => {
                    return it["@type"] && it["@type"].match(this.REGEXPS.jsonLdArticleTypes);
                  });
                  if (!parsed) {
                    return;
                  }
                }
                var schemaDotOrgRegex = /^https?\:\/\/schema\.org\/?$/;
                var matches = typeof parsed["@context"] === "string" && parsed["@context"].match(schemaDotOrgRegex) || typeof parsed["@context"] === "object" && typeof parsed["@context"]["@vocab"] == "string" && parsed["@context"]["@vocab"].match(schemaDotOrgRegex);
                if (!matches) {
                  return;
                }
                if (!parsed["@type"] && Array.isArray(parsed["@graph"])) {
                  parsed = parsed["@graph"].find((it) => {
                    return (it["@type"] || "").match(this.REGEXPS.jsonLdArticleTypes);
                  });
                }
                if (!parsed || !parsed["@type"] || !parsed["@type"].match(this.REGEXPS.jsonLdArticleTypes)) {
                  return;
                }
                metadata = {};
                if (typeof parsed.name === "string" && typeof parsed.headline === "string" && parsed.name !== parsed.headline) {
                  var title = this._getArticleTitle();
                  var nameMatches = this._textSimilarity(parsed.name, title) > 0.75;
                  var headlineMatches = this._textSimilarity(parsed.headline, title) > 0.75;
                  if (headlineMatches && !nameMatches) {
                    metadata.title = parsed.headline;
                  } else {
                    metadata.title = parsed.name;
                  }
                } else if (typeof parsed.name === "string") {
                  metadata.title = parsed.name.trim();
                } else if (typeof parsed.headline === "string") {
                  metadata.title = parsed.headline.trim();
                }
                if (parsed.author) {
                  if (typeof parsed.author.name === "string") {
                    metadata.byline = parsed.author.name.trim();
                  } else if (Array.isArray(parsed.author) && parsed.author[0] && typeof parsed.author[0].name === "string") {
                    metadata.byline = parsed.author.filter(function(author) {
                      return author && typeof author.name === "string";
                    }).map(function(author) {
                      return author.name.trim();
                    }).join(", ");
                  }
                }
                if (typeof parsed.description === "string") {
                  metadata.excerpt = parsed.description.trim();
                }
                if (parsed.publisher && typeof parsed.publisher.name === "string") {
                  metadata.siteName = parsed.publisher.name.trim();
                }
                if (typeof parsed.datePublished === "string") {
                  metadata.datePublished = parsed.datePublished.trim();
                }
              } catch (err) {
                this.log(err.message);
              }
            }
          });
          return metadata ? metadata : {};
        },
        /**
         * Attempts to get excerpt and byline metadata for the article.
         *
         * @param {Object} jsonld — object containing any metadata that
         * could be extracted from JSON-LD object.
         *
         * @return Object with optional "excerpt" and "byline" properties
         */
        _getArticleMetadata(jsonld) {
          var metadata = {};
          var values = {};
          var metaElements = this._doc.getElementsByTagName("meta");
          var propertyPattern = /\s*(article|dc|dcterm|og|twitter)\s*:\s*(author|creator|description|published_time|title|site_name)\s*/gi;
          var namePattern = /^\s*(?:(dc|dcterm|og|twitter|parsely|weibo:(article|webpage))\s*[-\.:]\s*)?(author|creator|pub-date|description|title|site_name)\s*$/i;
          this._forEachNode(metaElements, function(element) {
            var elementName = element.getAttribute("name");
            var elementProperty = element.getAttribute("property");
            var content = element.getAttribute("content");
            if (!content) {
              return;
            }
            var matches = null;
            var name = null;
            if (elementProperty) {
              matches = elementProperty.match(propertyPattern);
              if (matches) {
                name = matches[0].toLowerCase().replace(/\s/g, "");
                values[name] = content.trim();
              }
            }
            if (!matches && elementName && namePattern.test(elementName)) {
              name = elementName;
              if (content) {
                name = name.toLowerCase().replace(/\s/g, "").replace(/\./g, ":");
                values[name] = content.trim();
              }
            }
          });
          metadata.title = jsonld.title || values["dc:title"] || values["dcterm:title"] || values["og:title"] || values["weibo:article:title"] || values["weibo:webpage:title"] || values.title || values["twitter:title"] || values["parsely-title"];
          if (!metadata.title) {
            metadata.title = this._getArticleTitle();
          }
          const articleAuthor = typeof values["article:author"] === "string" && !this._isUrl(values["article:author"]) ? values["article:author"] : void 0;
          metadata.byline = jsonld.byline || values["dc:creator"] || values["dcterm:creator"] || values.author || values["parsely-author"] || articleAuthor;
          metadata.excerpt = jsonld.excerpt || values["dc:description"] || values["dcterm:description"] || values["og:description"] || values["weibo:article:description"] || values["weibo:webpage:description"] || values.description || values["twitter:description"];
          metadata.siteName = jsonld.siteName || values["og:site_name"];
          metadata.publishedTime = jsonld.datePublished || values["article:published_time"] || values["parsely-pub-date"] || null;
          metadata.title = this._unescapeHtmlEntities(metadata.title);
          metadata.byline = this._unescapeHtmlEntities(metadata.byline);
          metadata.excerpt = this._unescapeHtmlEntities(metadata.excerpt);
          metadata.siteName = this._unescapeHtmlEntities(metadata.siteName);
          metadata.publishedTime = this._unescapeHtmlEntities(metadata.publishedTime);
          return metadata;
        },
        /**
         * Check if node is image, or if node contains exactly only one image
         * whether as a direct child or as its descendants.
         *
         * @param Element
         **/
        _isSingleImage(node) {
          while (node) {
            if (node.tagName === "IMG") {
              return true;
            }
            if (node.children.length !== 1 || node.textContent.trim() !== "") {
              return false;
            }
            node = node.children[0];
          }
          return false;
        },
        /**
         * Find all <noscript> that are located after <img> nodes, and which contain only one
         * <img> element. Replace the first image with the image from inside the <noscript> tag,
         * and remove the <noscript> tag. This improves the quality of the images we use on
         * some sites (e.g. Medium).
         *
         * @param Element
         **/
        _unwrapNoscriptImages(doc) {
          var imgs = Array.from(doc.getElementsByTagName("img"));
          this._forEachNode(imgs, function(img) {
            for (var i = 0; i < img.attributes.length; i++) {
              var attr = img.attributes[i];
              switch (attr.name) {
                case "src":
                case "srcset":
                case "data-src":
                case "data-srcset":
                  return;
              }
              if (/\.(jpg|jpeg|png|webp)/i.test(attr.value)) {
                return;
              }
            }
            img.remove();
          });
          var noscripts = Array.from(doc.getElementsByTagName("noscript"));
          this._forEachNode(noscripts, function(noscript) {
            if (!this._isSingleImage(noscript)) {
              return;
            }
            var tmp = doc.createElement("div");
            tmp.innerHTML = noscript.innerHTML;
            var prevElement = noscript.previousElementSibling;
            if (prevElement && this._isSingleImage(prevElement)) {
              var prevImg = prevElement;
              if (prevImg.tagName !== "IMG") {
                prevImg = prevElement.getElementsByTagName("img")[0];
              }
              var newImg = tmp.getElementsByTagName("img")[0];
              for (var i = 0; i < prevImg.attributes.length; i++) {
                var attr = prevImg.attributes[i];
                if (attr.value === "") {
                  continue;
                }
                if (attr.name === "src" || attr.name === "srcset" || /\.(jpg|jpeg|png|webp)/i.test(attr.value)) {
                  if (newImg.getAttribute(attr.name) === attr.value) {
                    continue;
                  }
                  var attrName = attr.name;
                  if (newImg.hasAttribute(attrName)) {
                    attrName = "data-old-" + attrName;
                  }
                  newImg.setAttribute(attrName, attr.value);
                }
              }
              noscript.parentNode.replaceChild(tmp.firstElementChild, prevElement);
            }
          });
        },
        /**
         * Removes script tags from the document.
         *
         * @param Element
         **/
        _removeScripts(doc) {
          this._removeNodes(this._getAllNodesWithTag(doc, ["script", "noscript"]));
        },
        /**
         * Check if this node has only whitespace and a single element with given tag
         * Returns false if the DIV node contains non-empty text nodes
         * or if it contains no element with given tag or more than 1 element.
         *
         * @param Element
         * @param string tag of child element
         **/
        _hasSingleTagInsideElement(element, tag) {
          if (element.children.length != 1 || element.children[0].tagName !== tag) {
            return false;
          }
          return !this._someNode(element.childNodes, function(node) {
            return node.nodeType === this.TEXT_NODE && this.REGEXPS.hasContent.test(node.textContent);
          });
        },
        _isElementWithoutContent(node) {
          return node.nodeType === this.ELEMENT_NODE && !node.textContent.trim().length && (!node.children.length || node.children.length == node.getElementsByTagName("br").length + node.getElementsByTagName("hr").length);
        },
        /**
         * Determine whether element has any children block level elements.
         *
         * @param Element
         */
        _hasChildBlockElement(element) {
          return this._someNode(element.childNodes, function(node) {
            return this.DIV_TO_P_ELEMS.has(node.tagName) || this._hasChildBlockElement(node);
          });
        },
        /***
         * Determine if a node qualifies as phrasing content.
         * https://developer.mozilla.org/en-US/docs/Web/Guide/HTML/Content_categories#Phrasing_content
         **/
        _isPhrasingContent(node) {
          return node.nodeType === this.TEXT_NODE || this.PHRASING_ELEMS.includes(node.tagName) || (node.tagName === "A" || node.tagName === "DEL" || node.tagName === "INS") && this._everyNode(node.childNodes, this._isPhrasingContent);
        },
        _isWhitespace(node) {
          return node.nodeType === this.TEXT_NODE && node.textContent.trim().length === 0 || node.nodeType === this.ELEMENT_NODE && node.tagName === "BR";
        },
        /**
         * Get the inner text of a node - cross browser compatibly.
         * This also strips out any excess whitespace to be found.
         *
         * @param Element
         * @param Boolean normalizeSpaces (default: true)
         * @return string
         **/
        _getInnerText(e, normalizeSpaces) {
          normalizeSpaces = typeof normalizeSpaces === "undefined" ? true : normalizeSpaces;
          var textContent = e.textContent.trim();
          if (normalizeSpaces) {
            return textContent.replace(this.REGEXPS.normalize, " ");
          }
          return textContent;
        },
        /**
         * Get the number of times a string s appears in the node e.
         *
         * @param Element
         * @param string - what to split on. Default is ","
         * @return number (integer)
         **/
        _getCharCount(e, s) {
          s = s || ",";
          return this._getInnerText(e).split(s).length - 1;
        },
        /**
         * Remove the style attribute on every e and under.
         * TODO: Test if getElementsByTagName(*) is faster.
         *
         * @param Element
         * @return void
         **/
        _cleanStyles(e) {
          if (!e || e.tagName.toLowerCase() === "svg") {
            return;
          }
          for (var i = 0; i < this.PRESENTATIONAL_ATTRIBUTES.length; i++) {
            e.removeAttribute(this.PRESENTATIONAL_ATTRIBUTES[i]);
          }
          if (this.DEPRECATED_SIZE_ATTRIBUTE_ELEMS.includes(e.tagName)) {
            e.removeAttribute("width");
            e.removeAttribute("height");
          }
          var cur = e.firstElementChild;
          while (cur !== null) {
            this._cleanStyles(cur);
            cur = cur.nextElementSibling;
          }
        },
        /**
         * Get the density of links as a percentage of the content
         * This is the amount of text that is inside a link divided by the total text in the node.
         *
         * @param Element
         * @return number (float)
         **/
        _getLinkDensity(element) {
          var textLength = this._getInnerText(element).length;
          if (textLength === 0) {
            return 0;
          }
          var linkLength = 0;
          this._forEachNode(element.getElementsByTagName("a"), function(linkNode) {
            var href = linkNode.getAttribute("href");
            var coefficient = href && this.REGEXPS.hashUrl.test(href) ? 0.3 : 1;
            linkLength += this._getInnerText(linkNode).length * coefficient;
          });
          return linkLength / textLength;
        },
        /**
         * Get an elements class/id weight. Uses regular expressions to tell if this
         * element looks good or bad.
         *
         * @param Element
         * @return number (Integer)
         **/
        _getClassWeight(e) {
          if (!this._flagIsActive(this.FLAG_WEIGHT_CLASSES)) {
            return 0;
          }
          var weight = 0;
          if (typeof e.className === "string" && e.className !== "") {
            if (this.REGEXPS.negative.test(e.className)) {
              weight -= 25;
            }
            if (this.REGEXPS.positive.test(e.className)) {
              weight += 25;
            }
          }
          if (typeof e.id === "string" && e.id !== "") {
            if (this.REGEXPS.negative.test(e.id)) {
              weight -= 25;
            }
            if (this.REGEXPS.positive.test(e.id)) {
              weight += 25;
            }
          }
          return weight;
        },
        /**
         * Clean a node of all elements of type "tag".
         * (Unless it's a youtube/vimeo video. People love movies.)
         *
         * @param Element
         * @param string tag to clean
         * @return void
         **/
        _clean(e, tag) {
          var isEmbed = ["object", "embed", "iframe"].includes(tag);
          this._removeNodes(this._getAllNodesWithTag(e, [tag]), function(element) {
            if (isEmbed) {
              for (var i = 0; i < element.attributes.length; i++) {
                if (this._allowedVideoRegex.test(element.attributes[i].value)) {
                  return false;
                }
              }
              if (element.tagName === "object" && this._allowedVideoRegex.test(element.innerHTML)) {
                return false;
              }
            }
            return true;
          });
        },
        /**
         * Check if a given node has one of its ancestor tag name matching the
         * provided one.
         * @param  HTMLElement node
         * @param  String      tagName
         * @param  Number      maxDepth
         * @param  Function    filterFn a filter to invoke to determine whether this node 'counts'
         * @return Boolean
         */
        _hasAncestorTag(node, tagName, maxDepth, filterFn) {
          maxDepth = maxDepth || 3;
          tagName = tagName.toUpperCase();
          var depth = 0;
          while (node.parentNode) {
            if (maxDepth > 0 && depth > maxDepth) {
              return false;
            }
            if (node.parentNode.tagName === tagName && (!filterFn || filterFn(node.parentNode))) {
              return true;
            }
            node = node.parentNode;
            depth++;
          }
          return false;
        },
        /**
         * Return an object indicating how many rows and columns this table has.
         */
        _getRowAndColumnCount(table) {
          var rows = 0;
          var columns = 0;
          var trs = table.getElementsByTagName("tr");
          for (var i = 0; i < trs.length; i++) {
            var rowspan = trs[i].getAttribute("rowspan") || 0;
            if (rowspan) {
              rowspan = parseInt(rowspan, 10);
            }
            rows += rowspan || 1;
            var columnsInThisRow = 0;
            var cells = trs[i].getElementsByTagName("td");
            for (var j = 0; j < cells.length; j++) {
              var colspan = cells[j].getAttribute("colspan") || 0;
              if (colspan) {
                colspan = parseInt(colspan, 10);
              }
              columnsInThisRow += colspan || 1;
            }
            columns = Math.max(columns, columnsInThisRow);
          }
          return { rows, columns };
        },
        /**
         * Look for 'data' (as opposed to 'layout') tables, for which we use
         * similar checks as
         * https://searchfox.org/mozilla-central/rev/f82d5c549f046cb64ce5602bfd894b7ae807c8f8/accessible/generic/TableAccessible.cpp#19
         */
        _markDataTables(root2) {
          var tables = root2.getElementsByTagName("table");
          for (var i = 0; i < tables.length; i++) {
            var table = tables[i];
            var role = table.getAttribute("role");
            if (role == "presentation") {
              table._readabilityDataTable = false;
              continue;
            }
            var datatable = table.getAttribute("datatable");
            if (datatable == "0") {
              table._readabilityDataTable = false;
              continue;
            }
            var summary = table.getAttribute("summary");
            if (summary) {
              table._readabilityDataTable = true;
              continue;
            }
            var caption = table.getElementsByTagName("caption")[0];
            if (caption && caption.childNodes.length) {
              table._readabilityDataTable = true;
              continue;
            }
            var dataTableDescendants = ["col", "colgroup", "tfoot", "thead", "th"];
            var descendantExists = function(tag) {
              return !!table.getElementsByTagName(tag)[0];
            };
            if (dataTableDescendants.some(descendantExists)) {
              this.log("Data table because found data-y descendant");
              table._readabilityDataTable = true;
              continue;
            }
            if (table.getElementsByTagName("table")[0]) {
              table._readabilityDataTable = false;
              continue;
            }
            var sizeInfo = this._getRowAndColumnCount(table);
            if (sizeInfo.columns == 1 || sizeInfo.rows == 1) {
              table._readabilityDataTable = false;
              continue;
            }
            if (sizeInfo.rows >= 10 || sizeInfo.columns > 4) {
              table._readabilityDataTable = true;
              continue;
            }
            table._readabilityDataTable = sizeInfo.rows * sizeInfo.columns > 10;
          }
        },
        /* convert images and figures that have properties like data-src into images that can be loaded without JS */
        _fixLazyImages(root2) {
          this._forEachNode(
            this._getAllNodesWithTag(root2, ["img", "picture", "figure"]),
            function(elem) {
              if (elem.src && this.REGEXPS.b64DataUrl.test(elem.src)) {
                var parts = this.REGEXPS.b64DataUrl.exec(elem.src);
                if (parts[1] === "image/svg+xml") {
                  return;
                }
                var srcCouldBeRemoved = false;
                for (var i = 0; i < elem.attributes.length; i++) {
                  var attr = elem.attributes[i];
                  if (attr.name === "src") {
                    continue;
                  }
                  if (/\.(jpg|jpeg|png|webp)/i.test(attr.value)) {
                    srcCouldBeRemoved = true;
                    break;
                  }
                }
                if (srcCouldBeRemoved) {
                  var b64starts = parts[0].length;
                  var b64length = elem.src.length - b64starts;
                  if (b64length < 133) {
                    elem.removeAttribute("src");
                  }
                }
              }
              if ((elem.src || elem.srcset && elem.srcset != "null") && !elem.className.toLowerCase().includes("lazy")) {
                return;
              }
              for (var j = 0; j < elem.attributes.length; j++) {
                attr = elem.attributes[j];
                if (attr.name === "src" || attr.name === "srcset" || attr.name === "alt") {
                  continue;
                }
                var copyTo = null;
                if (/\.(jpg|jpeg|png|webp)\s+\d/.test(attr.value)) {
                  copyTo = "srcset";
                } else if (/^\s*\S+\.(jpg|jpeg|png|webp)\S*\s*$/.test(attr.value)) {
                  copyTo = "src";
                }
                if (copyTo) {
                  if (elem.tagName === "IMG" || elem.tagName === "PICTURE") {
                    elem.setAttribute(copyTo, attr.value);
                  } else if (elem.tagName === "FIGURE" && !this._getAllNodesWithTag(elem, ["img", "picture"]).length) {
                    var img = this._doc.createElement("img");
                    img.setAttribute(copyTo, attr.value);
                    elem.appendChild(img);
                  }
                }
              }
            }
          );
        },
        _getTextDensity(e, tags) {
          var textLength = this._getInnerText(e, true).length;
          if (textLength === 0) {
            return 0;
          }
          var childrenLength = 0;
          var children = this._getAllNodesWithTag(e, tags);
          this._forEachNode(
            children,
            (child) => childrenLength += this._getInnerText(child, true).length
          );
          return childrenLength / textLength;
        },
        /**
         * Clean an element of all tags of type "tag" if they look fishy.
         * "Fishy" is an algorithm based on content length, classnames, link density, number of images & embeds, etc.
         *
         * @return void
         **/
        _cleanConditionally(e, tag) {
          if (!this._flagIsActive(this.FLAG_CLEAN_CONDITIONALLY)) {
            return;
          }
          this._removeNodes(this._getAllNodesWithTag(e, [tag]), function(node) {
            var isDataTable = function(t) {
              return t._readabilityDataTable;
            };
            var isList = tag === "ul" || tag === "ol";
            if (!isList) {
              var listLength = 0;
              var listNodes = this._getAllNodesWithTag(node, ["ul", "ol"]);
              this._forEachNode(
                listNodes,
                (list) => listLength += this._getInnerText(list).length
              );
              isList = listLength / this._getInnerText(node).length > 0.9;
            }
            if (tag === "table" && isDataTable(node)) {
              return false;
            }
            if (this._hasAncestorTag(node, "table", -1, isDataTable)) {
              return false;
            }
            if (this._hasAncestorTag(node, "code")) {
              return false;
            }
            if ([...node.getElementsByTagName("table")].some(
              (tbl) => tbl._readabilityDataTable
            )) {
              return false;
            }
            var weight = this._getClassWeight(node);
            this.log("Cleaning Conditionally", node);
            var contentScore = 0;
            if (weight + contentScore < 0) {
              return true;
            }
            if (this._getCharCount(node, ",") < 10) {
              var p = node.getElementsByTagName("p").length;
              var img = node.getElementsByTagName("img").length;
              var li = node.getElementsByTagName("li").length - 100;
              var input = node.getElementsByTagName("input").length;
              var headingDensity = this._getTextDensity(node, [
                "h1",
                "h2",
                "h3",
                "h4",
                "h5",
                "h6"
              ]);
              var embedCount = 0;
              var embeds = this._getAllNodesWithTag(node, [
                "object",
                "embed",
                "iframe"
              ]);
              for (var i = 0; i < embeds.length; i++) {
                for (var j = 0; j < embeds[i].attributes.length; j++) {
                  if (this._allowedVideoRegex.test(embeds[i].attributes[j].value)) {
                    return false;
                  }
                }
                if (embeds[i].tagName === "object" && this._allowedVideoRegex.test(embeds[i].innerHTML)) {
                  return false;
                }
                embedCount++;
              }
              var innerText = this._getInnerText(node);
              if (this.REGEXPS.adWords.test(innerText) || this.REGEXPS.loadingWords.test(innerText)) {
                return true;
              }
              var contentLength = innerText.length;
              var linkDensity = this._getLinkDensity(node);
              var textishTags = ["SPAN", "LI", "TD"].concat(
                Array.from(this.DIV_TO_P_ELEMS)
              );
              var textDensity = this._getTextDensity(node, textishTags);
              var isFigureChild = this._hasAncestorTag(node, "figure");
              const shouldRemoveNode = () => {
                const errs = [];
                if (!isFigureChild && img > 1 && p / img < 0.5) {
                  errs.push(`Bad p to img ratio (img=${img}, p=${p})`);
                }
                if (!isList && li > p) {
                  errs.push(`Too many li's outside of a list. (li=${li} > p=${p})`);
                }
                if (input > Math.floor(p / 3)) {
                  errs.push(`Too many inputs per p. (input=${input}, p=${p})`);
                }
                if (!isList && !isFigureChild && headingDensity < 0.9 && contentLength < 25 && (img === 0 || img > 2) && linkDensity > 0) {
                  errs.push(
                    `Suspiciously short. (headingDensity=${headingDensity}, img=${img}, linkDensity=${linkDensity})`
                  );
                }
                if (!isList && weight < 25 && linkDensity > 0.2 + this._linkDensityModifier) {
                  errs.push(
                    `Low weight and a little linky. (linkDensity=${linkDensity})`
                  );
                }
                if (weight >= 25 && linkDensity > 0.5 + this._linkDensityModifier) {
                  errs.push(
                    `High weight and mostly links. (linkDensity=${linkDensity})`
                  );
                }
                if (embedCount === 1 && contentLength < 75 || embedCount > 1) {
                  errs.push(
                    `Suspicious embed. (embedCount=${embedCount}, contentLength=${contentLength})`
                  );
                }
                if (img === 0 && textDensity === 0) {
                  errs.push(
                    `No useful content. (img=${img}, textDensity=${textDensity})`
                  );
                }
                if (errs.length) {
                  this.log("Checks failed", errs);
                  return true;
                }
                return false;
              };
              var haveToRemove = shouldRemoveNode();
              if (isList && haveToRemove) {
                for (var x = 0; x < node.children.length; x++) {
                  let child = node.children[x];
                  if (child.children.length > 1) {
                    return haveToRemove;
                  }
                }
                let li_count = node.getElementsByTagName("li").length;
                if (img == li_count) {
                  return false;
                }
              }
              return haveToRemove;
            }
            return false;
          });
        },
        /**
         * Clean out elements that match the specified conditions
         *
         * @param Element
         * @param Function determines whether a node should be removed
         * @return void
         **/
        _cleanMatchedNodes(e, filter) {
          var endOfSearchMarkerNode = this._getNextNode(e, true);
          var next2 = this._getNextNode(e);
          while (next2 && next2 != endOfSearchMarkerNode) {
            if (filter.call(this, next2, next2.className + " " + next2.id)) {
              next2 = this._removeAndGetNext(next2);
            } else {
              next2 = this._getNextNode(next2);
            }
          }
        },
        /**
         * Clean out spurious headers from an Element.
         *
         * @param Element
         * @return void
         **/
        _cleanHeaders(e) {
          let headingNodes = this._getAllNodesWithTag(e, ["h1", "h2"]);
          this._removeNodes(headingNodes, function(node) {
            let shouldRemove = this._getClassWeight(node) < 0;
            if (shouldRemove) {
              this.log("Removing header with low class weight:", node);
            }
            return shouldRemove;
          });
        },
        /**
         * Check if this node is an H1 or H2 element whose content is mostly
         * the same as the article title.
         *
         * @param Element  the node to check.
         * @return boolean indicating whether this is a title-like header.
         */
        _headerDuplicatesTitle(node) {
          if (node.tagName != "H1" && node.tagName != "H2") {
            return false;
          }
          var heading = this._getInnerText(node, false);
          this.log("Evaluating similarity of header:", heading, this._articleTitle);
          return this._textSimilarity(this._articleTitle, heading) > 0.75;
        },
        _flagIsActive(flag) {
          return (this._flags & flag) > 0;
        },
        _removeFlag(flag) {
          this._flags = this._flags & ~flag;
        },
        _isProbablyVisible(node) {
          return (!node.style || node.style.display != "none") && (!node.style || node.style.visibility != "hidden") && !node.hasAttribute("hidden") && //check for "fallback-image" so that wikimedia math images are displayed
          (!node.hasAttribute("aria-hidden") || node.getAttribute("aria-hidden") != "true" || node.className && node.className.includes && node.className.includes("fallback-image"));
        },
        /**
         * Runs readability.
         *
         * Workflow:
         *  1. Prep the document by removing script tags, css, etc.
         *  2. Build readability's DOM tree.
         *  3. Grab the article content from the current dom tree.
         *  4. Replace the current DOM tree with the new one.
         *  5. Read peacefully.
         *
         * @return void
         **/
        parse() {
          if (this._maxElemsToParse > 0) {
            var numTags = this._doc.getElementsByTagName("*").length;
            if (numTags > this._maxElemsToParse) {
              throw new Error(
                "Aborting parsing document; " + numTags + " elements found"
              );
            }
          }
          this._unwrapNoscriptImages(this._doc);
          var jsonLd = this._disableJSONLD ? {} : this._getJSONLD(this._doc);
          this._removeScripts(this._doc);
          this._prepDocument();
          var metadata = this._getArticleMetadata(jsonLd);
          this._metadata = metadata;
          this._articleTitle = metadata.title;
          var articleContent = this._grabArticle();
          if (!articleContent) {
            return null;
          }
          this.log("Grabbed: " + articleContent.innerHTML);
          this._postProcessContent(articleContent);
          if (!metadata.excerpt) {
            var paragraphs = articleContent.getElementsByTagName("p");
            if (paragraphs.length) {
              metadata.excerpt = paragraphs[0].textContent.trim();
            }
          }
          var textContent = articleContent.textContent;
          return {
            title: this._articleTitle,
            byline: metadata.byline || this._articleByline,
            dir: this._articleDir,
            lang: this._articleLang,
            content: this._serializer(articleContent),
            textContent,
            length: textContent.length,
            excerpt: metadata.excerpt,
            siteName: metadata.siteName || this._articleSiteName,
            publishedTime: metadata.publishedTime
          };
        }
      };
      {
        module.exports = Readability2;
      }
    })(Readability);
    return Readability.exports;
  }
  var ReadabilityReaderable = { exports: {} };
  var hasRequiredReadabilityReaderable;
  function requireReadabilityReaderable() {
    if (hasRequiredReadabilityReaderable) return ReadabilityReaderable.exports;
    hasRequiredReadabilityReaderable = 1;
    (function(module) {
      var REGEXPS = {
        // NOTE: These two regular expressions are duplicated in
        // Readability.js. Please keep both copies in sync.
        unlikelyCandidates: /-ad-|ai2html|banner|breadcrumbs|combx|comment|community|cover-wrap|disqus|extra|footer|gdpr|header|legends|menu|related|remark|replies|rss|shoutbox|sidebar|skyscraper|social|sponsor|supplemental|ad-break|agegate|pagination|pager|popup|yom-remote/i,
        okMaybeItsACandidate: /and|article|body|column|content|main|shadow/i
      };
      function isNodeVisible(node) {
        return (!node.style || node.style.display != "none") && !node.hasAttribute("hidden") && //check for "fallback-image" so that wikimedia math images are displayed
        (!node.hasAttribute("aria-hidden") || node.getAttribute("aria-hidden") != "true" || node.className && node.className.includes && node.className.includes("fallback-image"));
      }
      function isProbablyReaderable(doc, options = {}) {
        if (typeof options == "function") {
          options = { visibilityChecker: options };
        }
        var defaultOptions = {
          minScore: 20,
          minContentLength: 140,
          visibilityChecker: isNodeVisible
        };
        options = Object.assign(defaultOptions, options);
        var nodes = doc.querySelectorAll("p, pre, article");
        var brNodes = doc.querySelectorAll("div > br");
        if (brNodes.length) {
          var set = new Set(nodes);
          [].forEach.call(brNodes, function(node) {
            set.add(node.parentNode);
          });
          nodes = Array.from(set);
        }
        var score = 0;
        return [].some.call(nodes, function(node) {
          if (!options.visibilityChecker(node)) {
            return false;
          }
          var matchString = node.className + " " + node.id;
          if (REGEXPS.unlikelyCandidates.test(matchString) && !REGEXPS.okMaybeItsACandidate.test(matchString)) {
            return false;
          }
          if (node.matches("li p")) {
            return false;
          }
          var textContentLength = node.textContent.trim().length;
          if (textContentLength < options.minContentLength) {
            return false;
          }
          score += Math.sqrt(textContentLength - options.minContentLength);
          if (score > options.minScore) {
            return true;
          }
          return false;
        });
      }
      {
        module.exports = isProbablyReaderable;
      }
    })(ReadabilityReaderable);
    return ReadabilityReaderable.exports;
  }
  var readability;
  var hasRequiredReadability;
  function requireReadability() {
    if (hasRequiredReadability) return readability;
    hasRequiredReadability = 1;
    var Readability2 = requireReadability$1();
    var isProbablyReaderable = requireReadabilityReaderable();
    readability = {
      Readability: Readability2,
      isProbablyReaderable
    };
    return readability;
  }
  var readabilityExports = requireReadability();
  function getMeta(name) {
    const el = document.querySelector(`meta[name="${name}"]`);
    return el?.content?.trim() || void 0;
  }
  function getOG(property) {
    const el = document.querySelector(`meta[property="${property}"]`);
    return el?.content?.trim() || void 0;
  }
  function getPublished() {
    const fromMeta = getOG("article:published_time") || getMeta("pubdate") || getMeta("date") || getMeta("publish_date") || void 0;
    if (fromMeta) return fromMeta;
    const timeEl = document.querySelector("time[datetime]");
    return timeEl?.getAttribute("datetime") || void 0;
  }
  function extractMarkdown() {
    const docClone = document.cloneNode(true);
    docClone.querySelectorAll("script, style, noscript").forEach((el) => el.remove());
    const reader = new readabilityExports.Readability(docClone);
    const article = reader.parse();
    const title = (article?.title || document.title || "").trim();
    const html = article?.content || document.body.innerHTML || "";
    const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
    const markdown = turndown.turndown(html);
    const url = location.href;
    const description = getMeta("description") || getOG("og:description") || void 0;
    const published = getPublished();
    return { title, url, markdown, meta: { published, description } };
  }
  const definition = defineContentScript({
    matches: ["<all_urls>"],
    main() {
      browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
        if (message?.type === "extract-markdown") {
          try {
            const result2 = extractMarkdown();
            sendResponse(result2);
          } catch (e) {
            sendResponse({ error: String(e) });
          }
          return true;
        }
      });
    }
  });
  function print$1(method, ...args) {
    if (typeof args[0] === "string") {
      const message = args.shift();
      method(`[wxt] ${message}`, ...args);
    } else {
      method("[wxt]", ...args);
    }
  }
  const logger$1 = {
    debug: (...args) => print$1(console.debug, ...args),
    log: (...args) => print$1(console.log, ...args),
    warn: (...args) => print$1(console.warn, ...args),
    error: (...args) => print$1(console.error, ...args)
  };
  class WxtLocationChangeEvent extends Event {
    constructor(newUrl, oldUrl) {
      super(WxtLocationChangeEvent.EVENT_NAME, {});
      this.newUrl = newUrl;
      this.oldUrl = oldUrl;
    }
    static EVENT_NAME = getUniqueEventName("wxt:locationchange");
  }
  function getUniqueEventName(eventName) {
    return `${browser?.runtime?.id}:${"extract"}:${eventName}`;
  }
  function createLocationWatcher(ctx) {
    let interval;
    let oldUrl;
    return {
      /**
       * Ensure the location watcher is actively looking for URL changes. If it's already watching,
       * this is a noop.
       */
      run() {
        if (interval != null) return;
        oldUrl = new URL(location.href);
        interval = ctx.setInterval(() => {
          let newUrl = new URL(location.href);
          if (newUrl.href !== oldUrl.href) {
            window.dispatchEvent(new WxtLocationChangeEvent(newUrl, oldUrl));
            oldUrl = newUrl;
          }
        }, 1e3);
      }
    };
  }
  class ContentScriptContext {
    constructor(contentScriptName, options) {
      this.contentScriptName = contentScriptName;
      this.options = options;
      this.abortController = new AbortController();
      if (this.isTopFrame) {
        this.listenForNewerScripts({ ignoreFirstEvent: true });
        this.stopOldScripts();
      } else {
        this.listenForNewerScripts();
      }
    }
    static SCRIPT_STARTED_MESSAGE_TYPE = getUniqueEventName(
      "wxt:content-script-started"
    );
    isTopFrame = window.self === window.top;
    abortController;
    locationWatcher = createLocationWatcher(this);
    receivedMessageIds = /* @__PURE__ */ new Set();
    get signal() {
      return this.abortController.signal;
    }
    abort(reason) {
      return this.abortController.abort(reason);
    }
    get isInvalid() {
      if (browser.runtime.id == null) {
        this.notifyInvalidated();
      }
      return this.signal.aborted;
    }
    get isValid() {
      return !this.isInvalid;
    }
    /**
     * Add a listener that is called when the content script's context is invalidated.
     *
     * @returns A function to remove the listener.
     *
     * @example
     * browser.runtime.onMessage.addListener(cb);
     * const removeInvalidatedListener = ctx.onInvalidated(() => {
     *   browser.runtime.onMessage.removeListener(cb);
     * })
     * // ...
     * removeInvalidatedListener();
     */
    onInvalidated(cb) {
      this.signal.addEventListener("abort", cb);
      return () => this.signal.removeEventListener("abort", cb);
    }
    /**
     * Return a promise that never resolves. Useful if you have an async function that shouldn't run
     * after the context is expired.
     *
     * @example
     * const getValueFromStorage = async () => {
     *   if (ctx.isInvalid) return ctx.block();
     *
     *   // ...
     * }
     */
    block() {
      return new Promise(() => {
      });
    }
    /**
     * Wrapper around `window.setInterval` that automatically clears the interval when invalidated.
     *
     * Intervals can be cleared by calling the normal `clearInterval` function.
     */
    setInterval(handler, timeout) {
      const id = setInterval(() => {
        if (this.isValid) handler();
      }, timeout);
      this.onInvalidated(() => clearInterval(id));
      return id;
    }
    /**
     * Wrapper around `window.setTimeout` that automatically clears the interval when invalidated.
     *
     * Timeouts can be cleared by calling the normal `setTimeout` function.
     */
    setTimeout(handler, timeout) {
      const id = setTimeout(() => {
        if (this.isValid) handler();
      }, timeout);
      this.onInvalidated(() => clearTimeout(id));
      return id;
    }
    /**
     * Wrapper around `window.requestAnimationFrame` that automatically cancels the request when
     * invalidated.
     *
     * Callbacks can be canceled by calling the normal `cancelAnimationFrame` function.
     */
    requestAnimationFrame(callback) {
      const id = requestAnimationFrame((...args) => {
        if (this.isValid) callback(...args);
      });
      this.onInvalidated(() => cancelAnimationFrame(id));
      return id;
    }
    /**
     * Wrapper around `window.requestIdleCallback` that automatically cancels the request when
     * invalidated.
     *
     * Callbacks can be canceled by calling the normal `cancelIdleCallback` function.
     */
    requestIdleCallback(callback, options) {
      const id = requestIdleCallback((...args) => {
        if (!this.signal.aborted) callback(...args);
      }, options);
      this.onInvalidated(() => cancelIdleCallback(id));
      return id;
    }
    addEventListener(target, type, handler, options) {
      if (type === "wxt:locationchange") {
        if (this.isValid) this.locationWatcher.run();
      }
      target.addEventListener?.(
        type.startsWith("wxt:") ? getUniqueEventName(type) : type,
        handler,
        {
          ...options,
          signal: this.signal
        }
      );
    }
    /**
     * @internal
     * Abort the abort controller and execute all `onInvalidated` listeners.
     */
    notifyInvalidated() {
      this.abort("Content script context invalidated");
      logger$1.debug(
        `Content script "${this.contentScriptName}" context invalidated`
      );
    }
    stopOldScripts() {
      window.postMessage(
        {
          type: ContentScriptContext.SCRIPT_STARTED_MESSAGE_TYPE,
          contentScriptName: this.contentScriptName,
          messageId: Math.random().toString(36).slice(2)
        },
        "*"
      );
    }
    verifyScriptStartedEvent(event) {
      const isScriptStartedEvent = event.data?.type === ContentScriptContext.SCRIPT_STARTED_MESSAGE_TYPE;
      const isSameContentScript = event.data?.contentScriptName === this.contentScriptName;
      const isNotDuplicate = !this.receivedMessageIds.has(event.data?.messageId);
      return isScriptStartedEvent && isSameContentScript && isNotDuplicate;
    }
    listenForNewerScripts(options) {
      let isFirst = true;
      const cb = (event) => {
        if (this.verifyScriptStartedEvent(event)) {
          this.receivedMessageIds.add(event.data.messageId);
          const wasFirst = isFirst;
          isFirst = false;
          if (wasFirst && options?.ignoreFirstEvent) return;
          this.notifyInvalidated();
        }
      };
      addEventListener("message", cb);
      this.onInvalidated(() => removeEventListener("message", cb));
    }
  }
  function initPlugins() {
  }
  function print(method, ...args) {
    if (typeof args[0] === "string") {
      const message = args.shift();
      method(`[wxt] ${message}`, ...args);
    } else {
      method("[wxt]", ...args);
    }
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  const result = (async () => {
    try {
      initPlugins();
      const { main, ...options } = definition;
      const ctx = new ContentScriptContext("extract", options);
      return await main(ctx);
    } catch (err) {
      logger.error(
        `The content script "${"extract"}" crashed on startup!`,
        err
      );
      throw err;
    }
  })();
  return result;
})();
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZXh0cmFjdC5qcyIsInNvdXJjZXMiOlsiLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3d4dEAwLjIwLjExX0B0eXBlcytub2RlQDIyLjE5LjFfaml0aUAyLjYuMV9saWdodG5pbmdjc3NAMS4zMC4yX3JvbGx1cEA0LjUzLjIvbm9kZV9tb2R1bGVzL3d4dC9kaXN0L3V0aWxzL2RlZmluZS1jb250ZW50LXNjcmlwdC5tanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vQHd4dC1kZXYrYnJvd3NlckAwLjEuNC9ub2RlX21vZHVsZXMvQHd4dC1kZXYvYnJvd3Nlci9zcmMvaW5kZXgubWpzIiwiLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3d4dEAwLjIwLjExX0B0eXBlcytub2RlQDIyLjE5LjFfaml0aUAyLjYuMV9saWdodG5pbmdjc3NAMS4zMC4yX3JvbGx1cEA0LjUzLjIvbm9kZV9tb2R1bGVzL3d4dC9kaXN0L2Jyb3dzZXIubWpzIiwiLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3R1cm5kb3duQDcuMi4yL25vZGVfbW9kdWxlcy90dXJuZG93bi9saWIvdHVybmRvd24uYnJvd3Nlci5lcy5qcyIsIi4uLy4uLy4uL25vZGVfbW9kdWxlcy8ucG5wbS9AbW96aWxsYStyZWFkYWJpbGl0eUAwLjYuMC9ub2RlX21vZHVsZXMvQG1vemlsbGEvcmVhZGFiaWxpdHkvUmVhZGFiaWxpdHkuanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vQG1vemlsbGErcmVhZGFiaWxpdHlAMC42LjAvbm9kZV9tb2R1bGVzL0Btb3ppbGxhL3JlYWRhYmlsaXR5L1JlYWRhYmlsaXR5LXJlYWRlcmFibGUuanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vQG1vemlsbGErcmVhZGFiaWxpdHlAMC42LjAvbm9kZV9tb2R1bGVzL0Btb3ppbGxhL3JlYWRhYmlsaXR5L2luZGV4LmpzIiwiLi4vLi4vLi4vZW50cnlwb2ludHMvZXh0cmFjdC5jb250ZW50LnRzIiwiLi4vLi4vLi4vbm9kZV9tb2R1bGVzLy5wbnBtL3d4dEAwLjIwLjExX0B0eXBlcytub2RlQDIyLjE5LjFfaml0aUAyLjYuMV9saWdodG5pbmdjc3NAMS4zMC4yX3JvbGx1cEA0LjUzLjIvbm9kZV9tb2R1bGVzL3d4dC9kaXN0L3V0aWxzL2ludGVybmFsL2xvZ2dlci5tanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vd3h0QDAuMjAuMTFfQHR5cGVzK25vZGVAMjIuMTkuMV9qaXRpQDIuNi4xX2xpZ2h0bmluZ2Nzc0AxLjMwLjJfcm9sbHVwQDQuNTMuMi9ub2RlX21vZHVsZXMvd3h0L2Rpc3QvdXRpbHMvaW50ZXJuYWwvY3VzdG9tLWV2ZW50cy5tanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vd3h0QDAuMjAuMTFfQHR5cGVzK25vZGVAMjIuMTkuMV9qaXRpQDIuNi4xX2xpZ2h0bmluZ2Nzc0AxLjMwLjJfcm9sbHVwQDQuNTMuMi9ub2RlX21vZHVsZXMvd3h0L2Rpc3QvdXRpbHMvaW50ZXJuYWwvbG9jYXRpb24td2F0Y2hlci5tanMiLCIuLi8uLi8uLi9ub2RlX21vZHVsZXMvLnBucG0vd3h0QDAuMjAuMTFfQHR5cGVzK25vZGVAMjIuMTkuMV9qaXRpQDIuNi4xX2xpZ2h0bmluZ2Nzc0AxLjMwLjJfcm9sbHVwQDQuNTMuMi9ub2RlX21vZHVsZXMvd3h0L2Rpc3QvdXRpbHMvY29udGVudC1zY3JpcHQtY29udGV4dC5tanMiXSwic291cmNlc0NvbnRlbnQiOlsiZXhwb3J0IGZ1bmN0aW9uIGRlZmluZUNvbnRlbnRTY3JpcHQoZGVmaW5pdGlvbikge1xuICByZXR1cm4gZGVmaW5pdGlvbjtcbn1cbiIsIi8vICNyZWdpb24gc25pcHBldFxuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBnbG9iYWxUaGlzLmJyb3dzZXI/LnJ1bnRpbWU/LmlkXG4gID8gZ2xvYmFsVGhpcy5icm93c2VyXG4gIDogZ2xvYmFsVGhpcy5jaHJvbWU7XG4vLyAjZW5kcmVnaW9uIHNuaXBwZXRcbiIsImltcG9ydCB7IGJyb3dzZXIgYXMgX2Jyb3dzZXIgfSBmcm9tIFwiQHd4dC1kZXYvYnJvd3NlclwiO1xuZXhwb3J0IGNvbnN0IGJyb3dzZXIgPSBfYnJvd3NlcjtcbmV4cG9ydCB7fTtcbiIsImZ1bmN0aW9uIGV4dGVuZCAoZGVzdGluYXRpb24pIHtcbiAgZm9yICh2YXIgaSA9IDE7IGkgPCBhcmd1bWVudHMubGVuZ3RoOyBpKyspIHtcbiAgICB2YXIgc291cmNlID0gYXJndW1lbnRzW2ldO1xuICAgIGZvciAodmFyIGtleSBpbiBzb3VyY2UpIHtcbiAgICAgIGlmIChzb3VyY2UuaGFzT3duUHJvcGVydHkoa2V5KSkgZGVzdGluYXRpb25ba2V5XSA9IHNvdXJjZVtrZXldO1xuICAgIH1cbiAgfVxuICByZXR1cm4gZGVzdGluYXRpb25cbn1cblxuZnVuY3Rpb24gcmVwZWF0IChjaGFyYWN0ZXIsIGNvdW50KSB7XG4gIHJldHVybiBBcnJheShjb3VudCArIDEpLmpvaW4oY2hhcmFjdGVyKVxufVxuXG5mdW5jdGlvbiB0cmltTGVhZGluZ05ld2xpbmVzIChzdHJpbmcpIHtcbiAgcmV0dXJuIHN0cmluZy5yZXBsYWNlKC9eXFxuKi8sICcnKVxufVxuXG5mdW5jdGlvbiB0cmltVHJhaWxpbmdOZXdsaW5lcyAoc3RyaW5nKSB7XG4gIC8vIGF2b2lkIG1hdGNoLWF0LWVuZCByZWdleHAgYm90dGxlbmVjaywgc2VlICMzNzBcbiAgdmFyIGluZGV4RW5kID0gc3RyaW5nLmxlbmd0aDtcbiAgd2hpbGUgKGluZGV4RW5kID4gMCAmJiBzdHJpbmdbaW5kZXhFbmQgLSAxXSA9PT0gJ1xcbicpIGluZGV4RW5kLS07XG4gIHJldHVybiBzdHJpbmcuc3Vic3RyaW5nKDAsIGluZGV4RW5kKVxufVxuXG5mdW5jdGlvbiB0cmltTmV3bGluZXMgKHN0cmluZykge1xuICByZXR1cm4gdHJpbVRyYWlsaW5nTmV3bGluZXModHJpbUxlYWRpbmdOZXdsaW5lcyhzdHJpbmcpKVxufVxuXG52YXIgYmxvY2tFbGVtZW50cyA9IFtcbiAgJ0FERFJFU1MnLCAnQVJUSUNMRScsICdBU0lERScsICdBVURJTycsICdCTE9DS1FVT1RFJywgJ0JPRFknLCAnQ0FOVkFTJyxcbiAgJ0NFTlRFUicsICdERCcsICdESVInLCAnRElWJywgJ0RMJywgJ0RUJywgJ0ZJRUxEU0VUJywgJ0ZJR0NBUFRJT04nLCAnRklHVVJFJyxcbiAgJ0ZPT1RFUicsICdGT1JNJywgJ0ZSQU1FU0VUJywgJ0gxJywgJ0gyJywgJ0gzJywgJ0g0JywgJ0g1JywgJ0g2JywgJ0hFQURFUicsXG4gICdIR1JPVVAnLCAnSFInLCAnSFRNTCcsICdJU0lOREVYJywgJ0xJJywgJ01BSU4nLCAnTUVOVScsICdOQVYnLCAnTk9GUkFNRVMnLFxuICAnTk9TQ1JJUFQnLCAnT0wnLCAnT1VUUFVUJywgJ1AnLCAnUFJFJywgJ1NFQ1RJT04nLCAnVEFCTEUnLCAnVEJPRFknLCAnVEQnLFxuICAnVEZPT1QnLCAnVEgnLCAnVEhFQUQnLCAnVFInLCAnVUwnXG5dO1xuXG5mdW5jdGlvbiBpc0Jsb2NrIChub2RlKSB7XG4gIHJldHVybiBpcyhub2RlLCBibG9ja0VsZW1lbnRzKVxufVxuXG52YXIgdm9pZEVsZW1lbnRzID0gW1xuICAnQVJFQScsICdCQVNFJywgJ0JSJywgJ0NPTCcsICdDT01NQU5EJywgJ0VNQkVEJywgJ0hSJywgJ0lNRycsICdJTlBVVCcsXG4gICdLRVlHRU4nLCAnTElOSycsICdNRVRBJywgJ1BBUkFNJywgJ1NPVVJDRScsICdUUkFDSycsICdXQlInXG5dO1xuXG5mdW5jdGlvbiBpc1ZvaWQgKG5vZGUpIHtcbiAgcmV0dXJuIGlzKG5vZGUsIHZvaWRFbGVtZW50cylcbn1cblxuZnVuY3Rpb24gaGFzVm9pZCAobm9kZSkge1xuICByZXR1cm4gaGFzKG5vZGUsIHZvaWRFbGVtZW50cylcbn1cblxudmFyIG1lYW5pbmdmdWxXaGVuQmxhbmtFbGVtZW50cyA9IFtcbiAgJ0EnLCAnVEFCTEUnLCAnVEhFQUQnLCAnVEJPRFknLCAnVEZPT1QnLCAnVEgnLCAnVEQnLCAnSUZSQU1FJywgJ1NDUklQVCcsXG4gICdBVURJTycsICdWSURFTydcbl07XG5cbmZ1bmN0aW9uIGlzTWVhbmluZ2Z1bFdoZW5CbGFuayAobm9kZSkge1xuICByZXR1cm4gaXMobm9kZSwgbWVhbmluZ2Z1bFdoZW5CbGFua0VsZW1lbnRzKVxufVxuXG5mdW5jdGlvbiBoYXNNZWFuaW5nZnVsV2hlbkJsYW5rIChub2RlKSB7XG4gIHJldHVybiBoYXMobm9kZSwgbWVhbmluZ2Z1bFdoZW5CbGFua0VsZW1lbnRzKVxufVxuXG5mdW5jdGlvbiBpcyAobm9kZSwgdGFnTmFtZXMpIHtcbiAgcmV0dXJuIHRhZ05hbWVzLmluZGV4T2Yobm9kZS5ub2RlTmFtZSkgPj0gMFxufVxuXG5mdW5jdGlvbiBoYXMgKG5vZGUsIHRhZ05hbWVzKSB7XG4gIHJldHVybiAoXG4gICAgbm9kZS5nZXRFbGVtZW50c0J5VGFnTmFtZSAmJlxuICAgIHRhZ05hbWVzLnNvbWUoZnVuY3Rpb24gKHRhZ05hbWUpIHtcbiAgICAgIHJldHVybiBub2RlLmdldEVsZW1lbnRzQnlUYWdOYW1lKHRhZ05hbWUpLmxlbmd0aFxuICAgIH0pXG4gIClcbn1cblxudmFyIHJ1bGVzID0ge307XG5cbnJ1bGVzLnBhcmFncmFwaCA9IHtcbiAgZmlsdGVyOiAncCcsXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50KSB7XG4gICAgcmV0dXJuICdcXG5cXG4nICsgY29udGVudCArICdcXG5cXG4nXG4gIH1cbn07XG5cbnJ1bGVzLmxpbmVCcmVhayA9IHtcbiAgZmlsdGVyOiAnYnInLFxuXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiBvcHRpb25zLmJyICsgJ1xcbidcbiAgfVxufTtcblxucnVsZXMuaGVhZGluZyA9IHtcbiAgZmlsdGVyOiBbJ2gxJywgJ2gyJywgJ2gzJywgJ2g0JywgJ2g1JywgJ2g2J10sXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlLCBvcHRpb25zKSB7XG4gICAgdmFyIGhMZXZlbCA9IE51bWJlcihub2RlLm5vZGVOYW1lLmNoYXJBdCgxKSk7XG5cbiAgICBpZiAob3B0aW9ucy5oZWFkaW5nU3R5bGUgPT09ICdzZXRleHQnICYmIGhMZXZlbCA8IDMpIHtcbiAgICAgIHZhciB1bmRlcmxpbmUgPSByZXBlYXQoKGhMZXZlbCA9PT0gMSA/ICc9JyA6ICctJyksIGNvbnRlbnQubGVuZ3RoKTtcbiAgICAgIHJldHVybiAoXG4gICAgICAgICdcXG5cXG4nICsgY29udGVudCArICdcXG4nICsgdW5kZXJsaW5lICsgJ1xcblxcbidcbiAgICAgIClcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuICdcXG5cXG4nICsgcmVwZWF0KCcjJywgaExldmVsKSArICcgJyArIGNvbnRlbnQgKyAnXFxuXFxuJ1xuICAgIH1cbiAgfVxufTtcblxucnVsZXMuYmxvY2txdW90ZSA9IHtcbiAgZmlsdGVyOiAnYmxvY2txdW90ZScsXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50KSB7XG4gICAgY29udGVudCA9IHRyaW1OZXdsaW5lcyhjb250ZW50KS5yZXBsYWNlKC9eL2dtLCAnPiAnKTtcbiAgICByZXR1cm4gJ1xcblxcbicgKyBjb250ZW50ICsgJ1xcblxcbidcbiAgfVxufTtcblxucnVsZXMubGlzdCA9IHtcbiAgZmlsdGVyOiBbJ3VsJywgJ29sJ10sXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgdmFyIHBhcmVudCA9IG5vZGUucGFyZW50Tm9kZTtcbiAgICBpZiAocGFyZW50Lm5vZGVOYW1lID09PSAnTEknICYmIHBhcmVudC5sYXN0RWxlbWVudENoaWxkID09PSBub2RlKSB7XG4gICAgICByZXR1cm4gJ1xcbicgKyBjb250ZW50XG4gICAgfSBlbHNlIHtcbiAgICAgIHJldHVybiAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuXFxuJ1xuICAgIH1cbiAgfVxufTtcblxucnVsZXMubGlzdEl0ZW0gPSB7XG4gIGZpbHRlcjogJ2xpJyxcblxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICB2YXIgcHJlZml4ID0gb3B0aW9ucy5idWxsZXRMaXN0TWFya2VyICsgJyAgICc7XG4gICAgdmFyIHBhcmVudCA9IG5vZGUucGFyZW50Tm9kZTtcbiAgICBpZiAocGFyZW50Lm5vZGVOYW1lID09PSAnT0wnKSB7XG4gICAgICB2YXIgc3RhcnQgPSBwYXJlbnQuZ2V0QXR0cmlidXRlKCdzdGFydCcpO1xuICAgICAgdmFyIGluZGV4ID0gQXJyYXkucHJvdG90eXBlLmluZGV4T2YuY2FsbChwYXJlbnQuY2hpbGRyZW4sIG5vZGUpO1xuICAgICAgcHJlZml4ID0gKHN0YXJ0ID8gTnVtYmVyKHN0YXJ0KSArIGluZGV4IDogaW5kZXggKyAxKSArICcuICAnO1xuICAgIH1cbiAgICB2YXIgaXNQYXJhZ3JhcGggPSAvXFxuJC8udGVzdChjb250ZW50KTtcbiAgICBjb250ZW50ID0gdHJpbU5ld2xpbmVzKGNvbnRlbnQpICsgKGlzUGFyYWdyYXBoID8gJ1xcbicgOiAnJyk7XG4gICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvXFxuL2dtLCAnXFxuJyArICcgJy5yZXBlYXQocHJlZml4Lmxlbmd0aCkpOyAvLyBpbmRlbnRcbiAgICByZXR1cm4gKFxuICAgICAgcHJlZml4ICsgY29udGVudCArIChub2RlLm5leHRTaWJsaW5nID8gJ1xcbicgOiAnJylcbiAgICApXG4gIH1cbn07XG5cbnJ1bGVzLmluZGVudGVkQ29kZUJsb2NrID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIChcbiAgICAgIG9wdGlvbnMuY29kZUJsb2NrU3R5bGUgPT09ICdpbmRlbnRlZCcgJiZcbiAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdQUkUnICYmXG4gICAgICBub2RlLmZpcnN0Q2hpbGQgJiZcbiAgICAgIG5vZGUuZmlyc3RDaGlsZC5ub2RlTmFtZSA9PT0gJ0NPREUnXG4gICAgKVxuICB9LFxuXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiAoXG4gICAgICAnXFxuXFxuICAgICcgK1xuICAgICAgbm9kZS5maXJzdENoaWxkLnRleHRDb250ZW50LnJlcGxhY2UoL1xcbi9nLCAnXFxuICAgICcpICtcbiAgICAgICdcXG5cXG4nXG4gICAgKVxuICB9XG59O1xuXG5ydWxlcy5mZW5jZWRDb2RlQmxvY2sgPSB7XG4gIGZpbHRlcjogZnVuY3Rpb24gKG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gKFxuICAgICAgb3B0aW9ucy5jb2RlQmxvY2tTdHlsZSA9PT0gJ2ZlbmNlZCcgJiZcbiAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdQUkUnICYmXG4gICAgICBub2RlLmZpcnN0Q2hpbGQgJiZcbiAgICAgIG5vZGUuZmlyc3RDaGlsZC5ub2RlTmFtZSA9PT0gJ0NPREUnXG4gICAgKVxuICB9LFxuXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIHZhciBjbGFzc05hbWUgPSBub2RlLmZpcnN0Q2hpbGQuZ2V0QXR0cmlidXRlKCdjbGFzcycpIHx8ICcnO1xuICAgIHZhciBsYW5ndWFnZSA9IChjbGFzc05hbWUubWF0Y2goL2xhbmd1YWdlLShcXFMrKS8pIHx8IFtudWxsLCAnJ10pWzFdO1xuICAgIHZhciBjb2RlID0gbm9kZS5maXJzdENoaWxkLnRleHRDb250ZW50O1xuXG4gICAgdmFyIGZlbmNlQ2hhciA9IG9wdGlvbnMuZmVuY2UuY2hhckF0KDApO1xuICAgIHZhciBmZW5jZVNpemUgPSAzO1xuICAgIHZhciBmZW5jZUluQ29kZVJlZ2V4ID0gbmV3IFJlZ0V4cCgnXicgKyBmZW5jZUNoYXIgKyAnezMsfScsICdnbScpO1xuXG4gICAgdmFyIG1hdGNoO1xuICAgIHdoaWxlICgobWF0Y2ggPSBmZW5jZUluQ29kZVJlZ2V4LmV4ZWMoY29kZSkpKSB7XG4gICAgICBpZiAobWF0Y2hbMF0ubGVuZ3RoID49IGZlbmNlU2l6ZSkge1xuICAgICAgICBmZW5jZVNpemUgPSBtYXRjaFswXS5sZW5ndGggKyAxO1xuICAgICAgfVxuICAgIH1cblxuICAgIHZhciBmZW5jZSA9IHJlcGVhdChmZW5jZUNoYXIsIGZlbmNlU2l6ZSk7XG5cbiAgICByZXR1cm4gKFxuICAgICAgJ1xcblxcbicgKyBmZW5jZSArIGxhbmd1YWdlICsgJ1xcbicgK1xuICAgICAgY29kZS5yZXBsYWNlKC9cXG4kLywgJycpICtcbiAgICAgICdcXG4nICsgZmVuY2UgKyAnXFxuXFxuJ1xuICAgIClcbiAgfVxufTtcblxucnVsZXMuaG9yaXpvbnRhbFJ1bGUgPSB7XG4gIGZpbHRlcjogJ2hyJyxcblxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICByZXR1cm4gJ1xcblxcbicgKyBvcHRpb25zLmhyICsgJ1xcblxcbidcbiAgfVxufTtcblxucnVsZXMuaW5saW5lTGluayA9IHtcbiAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSwgb3B0aW9ucykge1xuICAgIHJldHVybiAoXG4gICAgICBvcHRpb25zLmxpbmtTdHlsZSA9PT0gJ2lubGluZWQnICYmXG4gICAgICBub2RlLm5vZGVOYW1lID09PSAnQScgJiZcbiAgICAgIG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJylcbiAgICApXG4gIH0sXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgdmFyIGhyZWYgPSBub2RlLmdldEF0dHJpYnV0ZSgnaHJlZicpO1xuICAgIGlmIChocmVmKSBocmVmID0gaHJlZi5yZXBsYWNlKC8oWygpXSkvZywgJ1xcXFwkMScpO1xuICAgIHZhciB0aXRsZSA9IGNsZWFuQXR0cmlidXRlKG5vZGUuZ2V0QXR0cmlidXRlKCd0aXRsZScpKTtcbiAgICBpZiAodGl0bGUpIHRpdGxlID0gJyBcIicgKyB0aXRsZS5yZXBsYWNlKC9cIi9nLCAnXFxcXFwiJykgKyAnXCInO1xuICAgIHJldHVybiAnWycgKyBjb250ZW50ICsgJ10oJyArIGhyZWYgKyB0aXRsZSArICcpJ1xuICB9XG59O1xuXG5ydWxlcy5yZWZlcmVuY2VMaW5rID0ge1xuICBmaWx0ZXI6IGZ1bmN0aW9uIChub2RlLCBvcHRpb25zKSB7XG4gICAgcmV0dXJuIChcbiAgICAgIG9wdGlvbnMubGlua1N0eWxlID09PSAncmVmZXJlbmNlZCcgJiZcbiAgICAgIG5vZGUubm9kZU5hbWUgPT09ICdBJyAmJlxuICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoJ2hyZWYnKVxuICAgIClcbiAgfSxcblxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICB2YXIgaHJlZiA9IG5vZGUuZ2V0QXR0cmlidXRlKCdocmVmJyk7XG4gICAgdmFyIHRpdGxlID0gY2xlYW5BdHRyaWJ1dGUobm9kZS5nZXRBdHRyaWJ1dGUoJ3RpdGxlJykpO1xuICAgIGlmICh0aXRsZSkgdGl0bGUgPSAnIFwiJyArIHRpdGxlICsgJ1wiJztcbiAgICB2YXIgcmVwbGFjZW1lbnQ7XG4gICAgdmFyIHJlZmVyZW5jZTtcblxuICAgIHN3aXRjaCAob3B0aW9ucy5saW5rUmVmZXJlbmNlU3R5bGUpIHtcbiAgICAgIGNhc2UgJ2NvbGxhcHNlZCc6XG4gICAgICAgIHJlcGxhY2VtZW50ID0gJ1snICsgY29udGVudCArICddW10nO1xuICAgICAgICByZWZlcmVuY2UgPSAnWycgKyBjb250ZW50ICsgJ106ICcgKyBocmVmICsgdGl0bGU7XG4gICAgICAgIGJyZWFrXG4gICAgICBjYXNlICdzaG9ydGN1dCc6XG4gICAgICAgIHJlcGxhY2VtZW50ID0gJ1snICsgY29udGVudCArICddJztcbiAgICAgICAgcmVmZXJlbmNlID0gJ1snICsgY29udGVudCArICddOiAnICsgaHJlZiArIHRpdGxlO1xuICAgICAgICBicmVha1xuICAgICAgZGVmYXVsdDpcbiAgICAgICAgdmFyIGlkID0gdGhpcy5yZWZlcmVuY2VzLmxlbmd0aCArIDE7XG4gICAgICAgIHJlcGxhY2VtZW50ID0gJ1snICsgY29udGVudCArICddWycgKyBpZCArICddJztcbiAgICAgICAgcmVmZXJlbmNlID0gJ1snICsgaWQgKyAnXTogJyArIGhyZWYgKyB0aXRsZTtcbiAgICB9XG5cbiAgICB0aGlzLnJlZmVyZW5jZXMucHVzaChyZWZlcmVuY2UpO1xuICAgIHJldHVybiByZXBsYWNlbWVudFxuICB9LFxuXG4gIHJlZmVyZW5jZXM6IFtdLFxuXG4gIGFwcGVuZDogZnVuY3Rpb24gKG9wdGlvbnMpIHtcbiAgICB2YXIgcmVmZXJlbmNlcyA9ICcnO1xuICAgIGlmICh0aGlzLnJlZmVyZW5jZXMubGVuZ3RoKSB7XG4gICAgICByZWZlcmVuY2VzID0gJ1xcblxcbicgKyB0aGlzLnJlZmVyZW5jZXMuam9pbignXFxuJykgKyAnXFxuXFxuJztcbiAgICAgIHRoaXMucmVmZXJlbmNlcyA9IFtdOyAvLyBSZXNldCByZWZlcmVuY2VzXG4gICAgfVxuICAgIHJldHVybiByZWZlcmVuY2VzXG4gIH1cbn07XG5cbnJ1bGVzLmVtcGhhc2lzID0ge1xuICBmaWx0ZXI6IFsnZW0nLCAnaSddLFxuXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCwgbm9kZSwgb3B0aW9ucykge1xuICAgIGlmICghY29udGVudC50cmltKCkpIHJldHVybiAnJ1xuICAgIHJldHVybiBvcHRpb25zLmVtRGVsaW1pdGVyICsgY29udGVudCArIG9wdGlvbnMuZW1EZWxpbWl0ZXJcbiAgfVxufTtcblxucnVsZXMuc3Ryb25nID0ge1xuICBmaWx0ZXI6IFsnc3Ryb25nJywgJ2InXSxcblxuICByZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUsIG9wdGlvbnMpIHtcbiAgICBpZiAoIWNvbnRlbnQudHJpbSgpKSByZXR1cm4gJydcbiAgICByZXR1cm4gb3B0aW9ucy5zdHJvbmdEZWxpbWl0ZXIgKyBjb250ZW50ICsgb3B0aW9ucy5zdHJvbmdEZWxpbWl0ZXJcbiAgfVxufTtcblxucnVsZXMuY29kZSA9IHtcbiAgZmlsdGVyOiBmdW5jdGlvbiAobm9kZSkge1xuICAgIHZhciBoYXNTaWJsaW5ncyA9IG5vZGUucHJldmlvdXNTaWJsaW5nIHx8IG5vZGUubmV4dFNpYmxpbmc7XG4gICAgdmFyIGlzQ29kZUJsb2NrID0gbm9kZS5wYXJlbnROb2RlLm5vZGVOYW1lID09PSAnUFJFJyAmJiAhaGFzU2libGluZ3M7XG5cbiAgICByZXR1cm4gbm9kZS5ub2RlTmFtZSA9PT0gJ0NPREUnICYmICFpc0NvZGVCbG9ja1xuICB9LFxuXG4gIHJlcGxhY2VtZW50OiBmdW5jdGlvbiAoY29udGVudCkge1xuICAgIGlmICghY29udGVudCkgcmV0dXJuICcnXG4gICAgY29udGVudCA9IGNvbnRlbnQucmVwbGFjZSgvXFxyP1xcbnxcXHIvZywgJyAnKTtcblxuICAgIHZhciBleHRyYVNwYWNlID0gL15gfF4gLio/W14gXS4qICR8YCQvLnRlc3QoY29udGVudCkgPyAnICcgOiAnJztcbiAgICB2YXIgZGVsaW1pdGVyID0gJ2AnO1xuICAgIHZhciBtYXRjaGVzID0gY29udGVudC5tYXRjaCgvYCsvZ20pIHx8IFtdO1xuICAgIHdoaWxlIChtYXRjaGVzLmluZGV4T2YoZGVsaW1pdGVyKSAhPT0gLTEpIGRlbGltaXRlciA9IGRlbGltaXRlciArICdgJztcblxuICAgIHJldHVybiBkZWxpbWl0ZXIgKyBleHRyYVNwYWNlICsgY29udGVudCArIGV4dHJhU3BhY2UgKyBkZWxpbWl0ZXJcbiAgfVxufTtcblxucnVsZXMuaW1hZ2UgPSB7XG4gIGZpbHRlcjogJ2ltZycsXG5cbiAgcmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgdmFyIGFsdCA9IGNsZWFuQXR0cmlidXRlKG5vZGUuZ2V0QXR0cmlidXRlKCdhbHQnKSk7XG4gICAgdmFyIHNyYyA9IG5vZGUuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCAnJztcbiAgICB2YXIgdGl0bGUgPSBjbGVhbkF0dHJpYnV0ZShub2RlLmdldEF0dHJpYnV0ZSgndGl0bGUnKSk7XG4gICAgdmFyIHRpdGxlUGFydCA9IHRpdGxlID8gJyBcIicgKyB0aXRsZSArICdcIicgOiAnJztcbiAgICByZXR1cm4gc3JjID8gJyFbJyArIGFsdCArICddJyArICcoJyArIHNyYyArIHRpdGxlUGFydCArICcpJyA6ICcnXG4gIH1cbn07XG5cbmZ1bmN0aW9uIGNsZWFuQXR0cmlidXRlIChhdHRyaWJ1dGUpIHtcbiAgcmV0dXJuIGF0dHJpYnV0ZSA/IGF0dHJpYnV0ZS5yZXBsYWNlKC8oXFxuK1xccyopKy9nLCAnXFxuJykgOiAnJ1xufVxuXG4vKipcbiAqIE1hbmFnZXMgYSBjb2xsZWN0aW9uIG9mIHJ1bGVzIHVzZWQgdG8gY29udmVydCBIVE1MIHRvIE1hcmtkb3duXG4gKi9cblxuZnVuY3Rpb24gUnVsZXMgKG9wdGlvbnMpIHtcbiAgdGhpcy5vcHRpb25zID0gb3B0aW9ucztcbiAgdGhpcy5fa2VlcCA9IFtdO1xuICB0aGlzLl9yZW1vdmUgPSBbXTtcblxuICB0aGlzLmJsYW5rUnVsZSA9IHtcbiAgICByZXBsYWNlbWVudDogb3B0aW9ucy5ibGFua1JlcGxhY2VtZW50XG4gIH07XG5cbiAgdGhpcy5rZWVwUmVwbGFjZW1lbnQgPSBvcHRpb25zLmtlZXBSZXBsYWNlbWVudDtcblxuICB0aGlzLmRlZmF1bHRSdWxlID0ge1xuICAgIHJlcGxhY2VtZW50OiBvcHRpb25zLmRlZmF1bHRSZXBsYWNlbWVudFxuICB9O1xuXG4gIHRoaXMuYXJyYXkgPSBbXTtcbiAgZm9yICh2YXIga2V5IGluIG9wdGlvbnMucnVsZXMpIHRoaXMuYXJyYXkucHVzaChvcHRpb25zLnJ1bGVzW2tleV0pO1xufVxuXG5SdWxlcy5wcm90b3R5cGUgPSB7XG4gIGFkZDogZnVuY3Rpb24gKGtleSwgcnVsZSkge1xuICAgIHRoaXMuYXJyYXkudW5zaGlmdChydWxlKTtcbiAgfSxcblxuICBrZWVwOiBmdW5jdGlvbiAoZmlsdGVyKSB7XG4gICAgdGhpcy5fa2VlcC51bnNoaWZ0KHtcbiAgICAgIGZpbHRlcjogZmlsdGVyLFxuICAgICAgcmVwbGFjZW1lbnQ6IHRoaXMua2VlcFJlcGxhY2VtZW50XG4gICAgfSk7XG4gIH0sXG5cbiAgcmVtb3ZlOiBmdW5jdGlvbiAoZmlsdGVyKSB7XG4gICAgdGhpcy5fcmVtb3ZlLnVuc2hpZnQoe1xuICAgICAgZmlsdGVyOiBmaWx0ZXIsXG4gICAgICByZXBsYWNlbWVudDogZnVuY3Rpb24gKCkge1xuICAgICAgICByZXR1cm4gJydcbiAgICAgIH1cbiAgICB9KTtcbiAgfSxcblxuICBmb3JOb2RlOiBmdW5jdGlvbiAobm9kZSkge1xuICAgIGlmIChub2RlLmlzQmxhbmspIHJldHVybiB0aGlzLmJsYW5rUnVsZVxuICAgIHZhciBydWxlO1xuXG4gICAgaWYgKChydWxlID0gZmluZFJ1bGUodGhpcy5hcnJheSwgbm9kZSwgdGhpcy5vcHRpb25zKSkpIHJldHVybiBydWxlXG4gICAgaWYgKChydWxlID0gZmluZFJ1bGUodGhpcy5fa2VlcCwgbm9kZSwgdGhpcy5vcHRpb25zKSkpIHJldHVybiBydWxlXG4gICAgaWYgKChydWxlID0gZmluZFJ1bGUodGhpcy5fcmVtb3ZlLCBub2RlLCB0aGlzLm9wdGlvbnMpKSkgcmV0dXJuIHJ1bGVcblxuICAgIHJldHVybiB0aGlzLmRlZmF1bHRSdWxlXG4gIH0sXG5cbiAgZm9yRWFjaDogZnVuY3Rpb24gKGZuKSB7XG4gICAgZm9yICh2YXIgaSA9IDA7IGkgPCB0aGlzLmFycmF5Lmxlbmd0aDsgaSsrKSBmbih0aGlzLmFycmF5W2ldLCBpKTtcbiAgfVxufTtcblxuZnVuY3Rpb24gZmluZFJ1bGUgKHJ1bGVzLCBub2RlLCBvcHRpb25zKSB7XG4gIGZvciAodmFyIGkgPSAwOyBpIDwgcnVsZXMubGVuZ3RoOyBpKyspIHtcbiAgICB2YXIgcnVsZSA9IHJ1bGVzW2ldO1xuICAgIGlmIChmaWx0ZXJWYWx1ZShydWxlLCBub2RlLCBvcHRpb25zKSkgcmV0dXJuIHJ1bGVcbiAgfVxuICByZXR1cm4gdm9pZCAwXG59XG5cbmZ1bmN0aW9uIGZpbHRlclZhbHVlIChydWxlLCBub2RlLCBvcHRpb25zKSB7XG4gIHZhciBmaWx0ZXIgPSBydWxlLmZpbHRlcjtcbiAgaWYgKHR5cGVvZiBmaWx0ZXIgPT09ICdzdHJpbmcnKSB7XG4gICAgaWYgKGZpbHRlciA9PT0gbm9kZS5ub2RlTmFtZS50b0xvd2VyQ2FzZSgpKSByZXR1cm4gdHJ1ZVxuICB9IGVsc2UgaWYgKEFycmF5LmlzQXJyYXkoZmlsdGVyKSkge1xuICAgIGlmIChmaWx0ZXIuaW5kZXhPZihub2RlLm5vZGVOYW1lLnRvTG93ZXJDYXNlKCkpID4gLTEpIHJldHVybiB0cnVlXG4gIH0gZWxzZSBpZiAodHlwZW9mIGZpbHRlciA9PT0gJ2Z1bmN0aW9uJykge1xuICAgIGlmIChmaWx0ZXIuY2FsbChydWxlLCBub2RlLCBvcHRpb25zKSkgcmV0dXJuIHRydWVcbiAgfSBlbHNlIHtcbiAgICB0aHJvdyBuZXcgVHlwZUVycm9yKCdgZmlsdGVyYCBuZWVkcyB0byBiZSBhIHN0cmluZywgYXJyYXksIG9yIGZ1bmN0aW9uJylcbiAgfVxufVxuXG4vKipcbiAqIFRoZSBjb2xsYXBzZVdoaXRlc3BhY2UgZnVuY3Rpb24gaXMgYWRhcHRlZCBmcm9tIGNvbGxhcHNlLXdoaXRlc3BhY2VcbiAqIGJ5IEx1YyBUaGV2ZW5hcmQuXG4gKlxuICogVGhlIE1JVCBMaWNlbnNlIChNSVQpXG4gKlxuICogQ29weXJpZ2h0IChjKSAyMDE0IEx1YyBUaGV2ZW5hcmQgPGx1Y3RoZXZlbmFyZEBnbWFpbC5jb20+XG4gKlxuICogUGVybWlzc2lvbiBpcyBoZXJlYnkgZ3JhbnRlZCwgZnJlZSBvZiBjaGFyZ2UsIHRvIGFueSBwZXJzb24gb2J0YWluaW5nIGEgY29weVxuICogb2YgdGhpcyBzb2Z0d2FyZSBhbmQgYXNzb2NpYXRlZCBkb2N1bWVudGF0aW9uIGZpbGVzICh0aGUgXCJTb2Z0d2FyZVwiKSwgdG8gZGVhbFxuICogaW4gdGhlIFNvZnR3YXJlIHdpdGhvdXQgcmVzdHJpY3Rpb24sIGluY2x1ZGluZyB3aXRob3V0IGxpbWl0YXRpb24gdGhlIHJpZ2h0c1xuICogdG8gdXNlLCBjb3B5LCBtb2RpZnksIG1lcmdlLCBwdWJsaXNoLCBkaXN0cmlidXRlLCBzdWJsaWNlbnNlLCBhbmQvb3Igc2VsbFxuICogY29waWVzIG9mIHRoZSBTb2Z0d2FyZSwgYW5kIHRvIHBlcm1pdCBwZXJzb25zIHRvIHdob20gdGhlIFNvZnR3YXJlIGlzXG4gKiBmdXJuaXNoZWQgdG8gZG8gc28sIHN1YmplY3QgdG8gdGhlIGZvbGxvd2luZyBjb25kaXRpb25zOlxuICpcbiAqIFRoZSBhYm92ZSBjb3B5cmlnaHQgbm90aWNlIGFuZCB0aGlzIHBlcm1pc3Npb24gbm90aWNlIHNoYWxsIGJlIGluY2x1ZGVkIGluXG4gKiBhbGwgY29waWVzIG9yIHN1YnN0YW50aWFsIHBvcnRpb25zIG9mIHRoZSBTb2Z0d2FyZS5cbiAqXG4gKiBUSEUgU09GVFdBUkUgSVMgUFJPVklERUQgXCJBUyBJU1wiLCBXSVRIT1VUIFdBUlJBTlRZIE9GIEFOWSBLSU5ELCBFWFBSRVNTIE9SXG4gKiBJTVBMSUVELCBJTkNMVURJTkcgQlVUIE5PVCBMSU1JVEVEIFRPIFRIRSBXQVJSQU5USUVTIE9GIE1FUkNIQU5UQUJJTElUWSxcbiAqIEZJVE5FU1MgRk9SIEEgUEFSVElDVUxBUiBQVVJQT1NFIEFORCBOT05JTkZSSU5HRU1FTlQuIElOIE5PIEVWRU5UIFNIQUxMIFRIRVxuICogQVVUSE9SUyBPUiBDT1BZUklHSFQgSE9MREVSUyBCRSBMSUFCTEUgRk9SIEFOWSBDTEFJTSwgREFNQUdFUyBPUiBPVEhFUlxuICogTElBQklMSVRZLCBXSEVUSEVSIElOIEFOIEFDVElPTiBPRiBDT05UUkFDVCwgVE9SVCBPUiBPVEhFUldJU0UsIEFSSVNJTkcgRlJPTSxcbiAqIE9VVCBPRiBPUiBJTiBDT05ORUNUSU9OIFdJVEggVEhFIFNPRlRXQVJFIE9SIFRIRSBVU0UgT1IgT1RIRVIgREVBTElOR1MgSU5cbiAqIFRIRSBTT0ZUV0FSRS5cbiAqL1xuXG4vKipcbiAqIGNvbGxhcHNlV2hpdGVzcGFjZShvcHRpb25zKSByZW1vdmVzIGV4dHJhbmVvdXMgd2hpdGVzcGFjZSBmcm9tIGFuIHRoZSBnaXZlbiBlbGVtZW50LlxuICpcbiAqIEBwYXJhbSB7T2JqZWN0fSBvcHRpb25zXG4gKi9cbmZ1bmN0aW9uIGNvbGxhcHNlV2hpdGVzcGFjZSAob3B0aW9ucykge1xuICB2YXIgZWxlbWVudCA9IG9wdGlvbnMuZWxlbWVudDtcbiAgdmFyIGlzQmxvY2sgPSBvcHRpb25zLmlzQmxvY2s7XG4gIHZhciBpc1ZvaWQgPSBvcHRpb25zLmlzVm9pZDtcbiAgdmFyIGlzUHJlID0gb3B0aW9ucy5pc1ByZSB8fCBmdW5jdGlvbiAobm9kZSkge1xuICAgIHJldHVybiBub2RlLm5vZGVOYW1lID09PSAnUFJFJ1xuICB9O1xuXG4gIGlmICghZWxlbWVudC5maXJzdENoaWxkIHx8IGlzUHJlKGVsZW1lbnQpKSByZXR1cm5cblxuICB2YXIgcHJldlRleHQgPSBudWxsO1xuICB2YXIga2VlcExlYWRpbmdXcyA9IGZhbHNlO1xuXG4gIHZhciBwcmV2ID0gbnVsbDtcbiAgdmFyIG5vZGUgPSBuZXh0KHByZXYsIGVsZW1lbnQsIGlzUHJlKTtcblxuICB3aGlsZSAobm9kZSAhPT0gZWxlbWVudCkge1xuICAgIGlmIChub2RlLm5vZGVUeXBlID09PSAzIHx8IG5vZGUubm9kZVR5cGUgPT09IDQpIHsgLy8gTm9kZS5URVhUX05PREUgb3IgTm9kZS5DREFUQV9TRUNUSU9OX05PREVcbiAgICAgIHZhciB0ZXh0ID0gbm9kZS5kYXRhLnJlcGxhY2UoL1sgXFxyXFxuXFx0XSsvZywgJyAnKTtcblxuICAgICAgaWYgKCghcHJldlRleHQgfHwgLyAkLy50ZXN0KHByZXZUZXh0LmRhdGEpKSAmJlxuICAgICAgICAgICFrZWVwTGVhZGluZ1dzICYmIHRleHRbMF0gPT09ICcgJykge1xuICAgICAgICB0ZXh0ID0gdGV4dC5zdWJzdHIoMSk7XG4gICAgICB9XG5cbiAgICAgIC8vIGB0ZXh0YCBtaWdodCBiZSBlbXB0eSBhdCB0aGlzIHBvaW50LlxuICAgICAgaWYgKCF0ZXh0KSB7XG4gICAgICAgIG5vZGUgPSByZW1vdmUobm9kZSk7XG4gICAgICAgIGNvbnRpbnVlXG4gICAgICB9XG5cbiAgICAgIG5vZGUuZGF0YSA9IHRleHQ7XG5cbiAgICAgIHByZXZUZXh0ID0gbm9kZTtcbiAgICB9IGVsc2UgaWYgKG5vZGUubm9kZVR5cGUgPT09IDEpIHsgLy8gTm9kZS5FTEVNRU5UX05PREVcbiAgICAgIGlmIChpc0Jsb2NrKG5vZGUpIHx8IG5vZGUubm9kZU5hbWUgPT09ICdCUicpIHtcbiAgICAgICAgaWYgKHByZXZUZXh0KSB7XG4gICAgICAgICAgcHJldlRleHQuZGF0YSA9IHByZXZUZXh0LmRhdGEucmVwbGFjZSgvICQvLCAnJyk7XG4gICAgICAgIH1cblxuICAgICAgICBwcmV2VGV4dCA9IG51bGw7XG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSBmYWxzZTtcbiAgICAgIH0gZWxzZSBpZiAoaXNWb2lkKG5vZGUpIHx8IGlzUHJlKG5vZGUpKSB7XG4gICAgICAgIC8vIEF2b2lkIHRyaW1taW5nIHNwYWNlIGFyb3VuZCBub24tYmxvY2ssIG5vbi1CUiB2b2lkIGVsZW1lbnRzIGFuZCBpbmxpbmUgUFJFLlxuICAgICAgICBwcmV2VGV4dCA9IG51bGw7XG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChwcmV2VGV4dCkge1xuICAgICAgICAvLyBEcm9wIHByb3RlY3Rpb24gaWYgc2V0IHByZXZpb3VzbHkuXG4gICAgICAgIGtlZXBMZWFkaW5nV3MgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgbm9kZSA9IHJlbW92ZShub2RlKTtcbiAgICAgIGNvbnRpbnVlXG4gICAgfVxuXG4gICAgdmFyIG5leHROb2RlID0gbmV4dChwcmV2LCBub2RlLCBpc1ByZSk7XG4gICAgcHJldiA9IG5vZGU7XG4gICAgbm9kZSA9IG5leHROb2RlO1xuICB9XG5cbiAgaWYgKHByZXZUZXh0KSB7XG4gICAgcHJldlRleHQuZGF0YSA9IHByZXZUZXh0LmRhdGEucmVwbGFjZSgvICQvLCAnJyk7XG4gICAgaWYgKCFwcmV2VGV4dC5kYXRhKSB7XG4gICAgICByZW1vdmUocHJldlRleHQpO1xuICAgIH1cbiAgfVxufVxuXG4vKipcbiAqIHJlbW92ZShub2RlKSByZW1vdmVzIHRoZSBnaXZlbiBub2RlIGZyb20gdGhlIERPTSBhbmQgcmV0dXJucyB0aGVcbiAqIG5leHQgbm9kZSBpbiB0aGUgc2VxdWVuY2UuXG4gKlxuICogQHBhcmFtIHtOb2RlfSBub2RlXG4gKiBAcmV0dXJuIHtOb2RlfSBub2RlXG4gKi9cbmZ1bmN0aW9uIHJlbW92ZSAobm9kZSkge1xuICB2YXIgbmV4dCA9IG5vZGUubmV4dFNpYmxpbmcgfHwgbm9kZS5wYXJlbnROb2RlO1xuXG4gIG5vZGUucGFyZW50Tm9kZS5yZW1vdmVDaGlsZChub2RlKTtcblxuICByZXR1cm4gbmV4dFxufVxuXG4vKipcbiAqIG5leHQocHJldiwgY3VycmVudCwgaXNQcmUpIHJldHVybnMgdGhlIG5leHQgbm9kZSBpbiB0aGUgc2VxdWVuY2UsIGdpdmVuIHRoZVxuICogY3VycmVudCBhbmQgcHJldmlvdXMgbm9kZXMuXG4gKlxuICogQHBhcmFtIHtOb2RlfSBwcmV2XG4gKiBAcGFyYW0ge05vZGV9IGN1cnJlbnRcbiAqIEBwYXJhbSB7RnVuY3Rpb259IGlzUHJlXG4gKiBAcmV0dXJuIHtOb2RlfVxuICovXG5mdW5jdGlvbiBuZXh0IChwcmV2LCBjdXJyZW50LCBpc1ByZSkge1xuICBpZiAoKHByZXYgJiYgcHJldi5wYXJlbnROb2RlID09PSBjdXJyZW50KSB8fCBpc1ByZShjdXJyZW50KSkge1xuICAgIHJldHVybiBjdXJyZW50Lm5leHRTaWJsaW5nIHx8IGN1cnJlbnQucGFyZW50Tm9kZVxuICB9XG5cbiAgcmV0dXJuIGN1cnJlbnQuZmlyc3RDaGlsZCB8fCBjdXJyZW50Lm5leHRTaWJsaW5nIHx8IGN1cnJlbnQucGFyZW50Tm9kZVxufVxuXG4vKlxuICogU2V0IHVwIHdpbmRvdyBmb3IgTm9kZS5qc1xuICovXG5cbnZhciByb290ID0gKHR5cGVvZiB3aW5kb3cgIT09ICd1bmRlZmluZWQnID8gd2luZG93IDoge30pO1xuXG4vKlxuICogUGFyc2luZyBIVE1MIHN0cmluZ3NcbiAqL1xuXG5mdW5jdGlvbiBjYW5QYXJzZUhUTUxOYXRpdmVseSAoKSB7XG4gIHZhciBQYXJzZXIgPSByb290LkRPTVBhcnNlcjtcbiAgdmFyIGNhblBhcnNlID0gZmFsc2U7XG5cbiAgLy8gQWRhcHRlZCBmcm9tIGh0dHBzOi8vZ2lzdC5naXRodWIuY29tLzExMjkwMzFcbiAgLy8gRmlyZWZveC9PcGVyYS9JRSB0aHJvdyBlcnJvcnMgb24gdW5zdXBwb3J0ZWQgdHlwZXNcbiAgdHJ5IHtcbiAgICAvLyBXZWJLaXQgcmV0dXJucyBudWxsIG9uIHVuc3VwcG9ydGVkIHR5cGVzXG4gICAgaWYgKG5ldyBQYXJzZXIoKS5wYXJzZUZyb21TdHJpbmcoJycsICd0ZXh0L2h0bWwnKSkge1xuICAgICAgY2FuUGFyc2UgPSB0cnVlO1xuICAgIH1cbiAgfSBjYXRjaCAoZSkge31cblxuICByZXR1cm4gY2FuUGFyc2Vcbn1cblxuZnVuY3Rpb24gY3JlYXRlSFRNTFBhcnNlciAoKSB7XG4gIHZhciBQYXJzZXIgPSBmdW5jdGlvbiAoKSB7fTtcblxuICB7XG4gICAgaWYgKHNob3VsZFVzZUFjdGl2ZVgoKSkge1xuICAgICAgUGFyc2VyLnByb3RvdHlwZS5wYXJzZUZyb21TdHJpbmcgPSBmdW5jdGlvbiAoc3RyaW5nKSB7XG4gICAgICAgIHZhciBkb2MgPSBuZXcgd2luZG93LkFjdGl2ZVhPYmplY3QoJ2h0bWxmaWxlJyk7XG4gICAgICAgIGRvYy5kZXNpZ25Nb2RlID0gJ29uJzsgLy8gZGlzYWJsZSBvbi1wYWdlIHNjcmlwdHNcbiAgICAgICAgZG9jLm9wZW4oKTtcbiAgICAgICAgZG9jLndyaXRlKHN0cmluZyk7XG4gICAgICAgIGRvYy5jbG9zZSgpO1xuICAgICAgICByZXR1cm4gZG9jXG4gICAgICB9O1xuICAgIH0gZWxzZSB7XG4gICAgICBQYXJzZXIucHJvdG90eXBlLnBhcnNlRnJvbVN0cmluZyA9IGZ1bmN0aW9uIChzdHJpbmcpIHtcbiAgICAgICAgdmFyIGRvYyA9IGRvY3VtZW50LmltcGxlbWVudGF0aW9uLmNyZWF0ZUhUTUxEb2N1bWVudCgnJyk7XG4gICAgICAgIGRvYy5vcGVuKCk7XG4gICAgICAgIGRvYy53cml0ZShzdHJpbmcpO1xuICAgICAgICBkb2MuY2xvc2UoKTtcbiAgICAgICAgcmV0dXJuIGRvY1xuICAgICAgfTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIFBhcnNlclxufVxuXG5mdW5jdGlvbiBzaG91bGRVc2VBY3RpdmVYICgpIHtcbiAgdmFyIHVzZUFjdGl2ZVggPSBmYWxzZTtcbiAgdHJ5IHtcbiAgICBkb2N1bWVudC5pbXBsZW1lbnRhdGlvbi5jcmVhdGVIVE1MRG9jdW1lbnQoJycpLm9wZW4oKTtcbiAgfSBjYXRjaCAoZSkge1xuICAgIGlmIChyb290LkFjdGl2ZVhPYmplY3QpIHVzZUFjdGl2ZVggPSB0cnVlO1xuICB9XG4gIHJldHVybiB1c2VBY3RpdmVYXG59XG5cbnZhciBIVE1MUGFyc2VyID0gY2FuUGFyc2VIVE1MTmF0aXZlbHkoKSA/IHJvb3QuRE9NUGFyc2VyIDogY3JlYXRlSFRNTFBhcnNlcigpO1xuXG5mdW5jdGlvbiBSb290Tm9kZSAoaW5wdXQsIG9wdGlvbnMpIHtcbiAgdmFyIHJvb3Q7XG4gIGlmICh0eXBlb2YgaW5wdXQgPT09ICdzdHJpbmcnKSB7XG4gICAgdmFyIGRvYyA9IGh0bWxQYXJzZXIoKS5wYXJzZUZyb21TdHJpbmcoXG4gICAgICAvLyBET00gcGFyc2VycyBhcnJhbmdlIGVsZW1lbnRzIGluIHRoZSA8aGVhZD4gYW5kIDxib2R5Pi5cbiAgICAgIC8vIFdyYXBwaW5nIGluIGEgY3VzdG9tIGVsZW1lbnQgZW5zdXJlcyBlbGVtZW50cyBhcmUgcmVsaWFibHkgYXJyYW5nZWQgaW5cbiAgICAgIC8vIGEgc2luZ2xlIGVsZW1lbnQuXG4gICAgICAnPHgtdHVybmRvd24gaWQ9XCJ0dXJuZG93bi1yb290XCI+JyArIGlucHV0ICsgJzwveC10dXJuZG93bj4nLFxuICAgICAgJ3RleHQvaHRtbCdcbiAgICApO1xuICAgIHJvb3QgPSBkb2MuZ2V0RWxlbWVudEJ5SWQoJ3R1cm5kb3duLXJvb3QnKTtcbiAgfSBlbHNlIHtcbiAgICByb290ID0gaW5wdXQuY2xvbmVOb2RlKHRydWUpO1xuICB9XG4gIGNvbGxhcHNlV2hpdGVzcGFjZSh7XG4gICAgZWxlbWVudDogcm9vdCxcbiAgICBpc0Jsb2NrOiBpc0Jsb2NrLFxuICAgIGlzVm9pZDogaXNWb2lkLFxuICAgIGlzUHJlOiBvcHRpb25zLnByZWZvcm1hdHRlZENvZGUgPyBpc1ByZU9yQ29kZSA6IG51bGxcbiAgfSk7XG5cbiAgcmV0dXJuIHJvb3Rcbn1cblxudmFyIF9odG1sUGFyc2VyO1xuZnVuY3Rpb24gaHRtbFBhcnNlciAoKSB7XG4gIF9odG1sUGFyc2VyID0gX2h0bWxQYXJzZXIgfHwgbmV3IEhUTUxQYXJzZXIoKTtcbiAgcmV0dXJuIF9odG1sUGFyc2VyXG59XG5cbmZ1bmN0aW9uIGlzUHJlT3JDb2RlIChub2RlKSB7XG4gIHJldHVybiBub2RlLm5vZGVOYW1lID09PSAnUFJFJyB8fCBub2RlLm5vZGVOYW1lID09PSAnQ09ERSdcbn1cblxuZnVuY3Rpb24gTm9kZSAobm9kZSwgb3B0aW9ucykge1xuICBub2RlLmlzQmxvY2sgPSBpc0Jsb2NrKG5vZGUpO1xuICBub2RlLmlzQ29kZSA9IG5vZGUubm9kZU5hbWUgPT09ICdDT0RFJyB8fCBub2RlLnBhcmVudE5vZGUuaXNDb2RlO1xuICBub2RlLmlzQmxhbmsgPSBpc0JsYW5rKG5vZGUpO1xuICBub2RlLmZsYW5raW5nV2hpdGVzcGFjZSA9IGZsYW5raW5nV2hpdGVzcGFjZShub2RlLCBvcHRpb25zKTtcbiAgcmV0dXJuIG5vZGVcbn1cblxuZnVuY3Rpb24gaXNCbGFuayAobm9kZSkge1xuICByZXR1cm4gKFxuICAgICFpc1ZvaWQobm9kZSkgJiZcbiAgICAhaXNNZWFuaW5nZnVsV2hlbkJsYW5rKG5vZGUpICYmXG4gICAgL15cXHMqJC9pLnRlc3Qobm9kZS50ZXh0Q29udGVudCkgJiZcbiAgICAhaGFzVm9pZChub2RlKSAmJlxuICAgICFoYXNNZWFuaW5nZnVsV2hlbkJsYW5rKG5vZGUpXG4gIClcbn1cblxuZnVuY3Rpb24gZmxhbmtpbmdXaGl0ZXNwYWNlIChub2RlLCBvcHRpb25zKSB7XG4gIGlmIChub2RlLmlzQmxvY2sgfHwgKG9wdGlvbnMucHJlZm9ybWF0dGVkQ29kZSAmJiBub2RlLmlzQ29kZSkpIHtcbiAgICByZXR1cm4geyBsZWFkaW5nOiAnJywgdHJhaWxpbmc6ICcnIH1cbiAgfVxuXG4gIHZhciBlZGdlcyA9IGVkZ2VXaGl0ZXNwYWNlKG5vZGUudGV4dENvbnRlbnQpO1xuXG4gIC8vIGFiYW5kb24gbGVhZGluZyBBU0NJSSBXUyBpZiBsZWZ0LWZsYW5rZWQgYnkgQVNDSUkgV1NcbiAgaWYgKGVkZ2VzLmxlYWRpbmdBc2NpaSAmJiBpc0ZsYW5rZWRCeVdoaXRlc3BhY2UoJ2xlZnQnLCBub2RlLCBvcHRpb25zKSkge1xuICAgIGVkZ2VzLmxlYWRpbmcgPSBlZGdlcy5sZWFkaW5nTm9uQXNjaWk7XG4gIH1cblxuICAvLyBhYmFuZG9uIHRyYWlsaW5nIEFTQ0lJIFdTIGlmIHJpZ2h0LWZsYW5rZWQgYnkgQVNDSUkgV1NcbiAgaWYgKGVkZ2VzLnRyYWlsaW5nQXNjaWkgJiYgaXNGbGFua2VkQnlXaGl0ZXNwYWNlKCdyaWdodCcsIG5vZGUsIG9wdGlvbnMpKSB7XG4gICAgZWRnZXMudHJhaWxpbmcgPSBlZGdlcy50cmFpbGluZ05vbkFzY2lpO1xuICB9XG5cbiAgcmV0dXJuIHsgbGVhZGluZzogZWRnZXMubGVhZGluZywgdHJhaWxpbmc6IGVkZ2VzLnRyYWlsaW5nIH1cbn1cblxuZnVuY3Rpb24gZWRnZVdoaXRlc3BhY2UgKHN0cmluZykge1xuICB2YXIgbSA9IHN0cmluZy5tYXRjaCgvXigoWyBcXHRcXHJcXG5dKikoXFxzKikpKD86KD89XFxTKVtcXHNcXFNdKlxcUyk/KChcXHMqPykoWyBcXHRcXHJcXG5dKikpJC8pO1xuICByZXR1cm4ge1xuICAgIGxlYWRpbmc6IG1bMV0sIC8vIHdob2xlIHN0cmluZyBmb3Igd2hpdGVzcGFjZS1vbmx5IHN0cmluZ3NcbiAgICBsZWFkaW5nQXNjaWk6IG1bMl0sXG4gICAgbGVhZGluZ05vbkFzY2lpOiBtWzNdLFxuICAgIHRyYWlsaW5nOiBtWzRdLCAvLyBlbXB0eSBmb3Igd2hpdGVzcGFjZS1vbmx5IHN0cmluZ3NcbiAgICB0cmFpbGluZ05vbkFzY2lpOiBtWzVdLFxuICAgIHRyYWlsaW5nQXNjaWk6IG1bNl1cbiAgfVxufVxuXG5mdW5jdGlvbiBpc0ZsYW5rZWRCeVdoaXRlc3BhY2UgKHNpZGUsIG5vZGUsIG9wdGlvbnMpIHtcbiAgdmFyIHNpYmxpbmc7XG4gIHZhciByZWdFeHA7XG4gIHZhciBpc0ZsYW5rZWQ7XG5cbiAgaWYgKHNpZGUgPT09ICdsZWZ0Jykge1xuICAgIHNpYmxpbmcgPSBub2RlLnByZXZpb3VzU2libGluZztcbiAgICByZWdFeHAgPSAvICQvO1xuICB9IGVsc2Uge1xuICAgIHNpYmxpbmcgPSBub2RlLm5leHRTaWJsaW5nO1xuICAgIHJlZ0V4cCA9IC9eIC87XG4gIH1cblxuICBpZiAoc2libGluZykge1xuICAgIGlmIChzaWJsaW5nLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICBpc0ZsYW5rZWQgPSByZWdFeHAudGVzdChzaWJsaW5nLm5vZGVWYWx1ZSk7XG4gICAgfSBlbHNlIGlmIChvcHRpb25zLnByZWZvcm1hdHRlZENvZGUgJiYgc2libGluZy5ub2RlTmFtZSA9PT0gJ0NPREUnKSB7XG4gICAgICBpc0ZsYW5rZWQgPSBmYWxzZTtcbiAgICB9IGVsc2UgaWYgKHNpYmxpbmcubm9kZVR5cGUgPT09IDEgJiYgIWlzQmxvY2soc2libGluZykpIHtcbiAgICAgIGlzRmxhbmtlZCA9IHJlZ0V4cC50ZXN0KHNpYmxpbmcudGV4dENvbnRlbnQpO1xuICAgIH1cbiAgfVxuICByZXR1cm4gaXNGbGFua2VkXG59XG5cbnZhciByZWR1Y2UgPSBBcnJheS5wcm90b3R5cGUucmVkdWNlO1xudmFyIGVzY2FwZXMgPSBbXG4gIFsvXFxcXC9nLCAnXFxcXFxcXFwnXSxcbiAgWy9cXCovZywgJ1xcXFwqJ10sXG4gIFsvXi0vZywgJ1xcXFwtJ10sXG4gIFsvXlxcKyAvZywgJ1xcXFwrICddLFxuICBbL14oPSspL2csICdcXFxcJDEnXSxcbiAgWy9eKCN7MSw2fSkgL2csICdcXFxcJDEgJ10sXG4gIFsvYC9nLCAnXFxcXGAnXSxcbiAgWy9efn5+L2csICdcXFxcfn5+J10sXG4gIFsvXFxbL2csICdcXFxcWyddLFxuICBbL1xcXS9nLCAnXFxcXF0nXSxcbiAgWy9ePi9nLCAnXFxcXD4nXSxcbiAgWy9fL2csICdcXFxcXyddLFxuICBbL14oXFxkKylcXC4gL2csICckMVxcXFwuICddXG5dO1xuXG5mdW5jdGlvbiBUdXJuZG93blNlcnZpY2UgKG9wdGlvbnMpIHtcbiAgaWYgKCEodGhpcyBpbnN0YW5jZW9mIFR1cm5kb3duU2VydmljZSkpIHJldHVybiBuZXcgVHVybmRvd25TZXJ2aWNlKG9wdGlvbnMpXG5cbiAgdmFyIGRlZmF1bHRzID0ge1xuICAgIHJ1bGVzOiBydWxlcyxcbiAgICBoZWFkaW5nU3R5bGU6ICdzZXRleHQnLFxuICAgIGhyOiAnKiAqIConLFxuICAgIGJ1bGxldExpc3RNYXJrZXI6ICcqJyxcbiAgICBjb2RlQmxvY2tTdHlsZTogJ2luZGVudGVkJyxcbiAgICBmZW5jZTogJ2BgYCcsXG4gICAgZW1EZWxpbWl0ZXI6ICdfJyxcbiAgICBzdHJvbmdEZWxpbWl0ZXI6ICcqKicsXG4gICAgbGlua1N0eWxlOiAnaW5saW5lZCcsXG4gICAgbGlua1JlZmVyZW5jZVN0eWxlOiAnZnVsbCcsXG4gICAgYnI6ICcgICcsXG4gICAgcHJlZm9ybWF0dGVkQ29kZTogZmFsc2UsXG4gICAgYmxhbmtSZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICAgIHJldHVybiBub2RlLmlzQmxvY2sgPyAnXFxuXFxuJyA6ICcnXG4gICAgfSxcbiAgICBrZWVwUmVwbGFjZW1lbnQ6IGZ1bmN0aW9uIChjb250ZW50LCBub2RlKSB7XG4gICAgICByZXR1cm4gbm9kZS5pc0Jsb2NrID8gJ1xcblxcbicgKyBub2RlLm91dGVySFRNTCArICdcXG5cXG4nIDogbm9kZS5vdXRlckhUTUxcbiAgICB9LFxuICAgIGRlZmF1bHRSZXBsYWNlbWVudDogZnVuY3Rpb24gKGNvbnRlbnQsIG5vZGUpIHtcbiAgICAgIHJldHVybiBub2RlLmlzQmxvY2sgPyAnXFxuXFxuJyArIGNvbnRlbnQgKyAnXFxuXFxuJyA6IGNvbnRlbnRcbiAgICB9XG4gIH07XG4gIHRoaXMub3B0aW9ucyA9IGV4dGVuZCh7fSwgZGVmYXVsdHMsIG9wdGlvbnMpO1xuICB0aGlzLnJ1bGVzID0gbmV3IFJ1bGVzKHRoaXMub3B0aW9ucyk7XG59XG5cblR1cm5kb3duU2VydmljZS5wcm90b3R5cGUgPSB7XG4gIC8qKlxuICAgKiBUaGUgZW50cnkgcG9pbnQgZm9yIGNvbnZlcnRpbmcgYSBzdHJpbmcgb3IgRE9NIG5vZGUgdG8gTWFya2Rvd25cbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ3xIVE1MRWxlbWVudH0gaW5wdXQgVGhlIHN0cmluZyBvciBET00gbm9kZSB0byBjb252ZXJ0XG4gICAqIEByZXR1cm5zIEEgTWFya2Rvd24gcmVwcmVzZW50YXRpb24gb2YgdGhlIGlucHV0XG4gICAqIEB0eXBlIFN0cmluZ1xuICAgKi9cblxuICB0dXJuZG93bjogZnVuY3Rpb24gKGlucHV0KSB7XG4gICAgaWYgKCFjYW5Db252ZXJ0KGlucHV0KSkge1xuICAgICAgdGhyb3cgbmV3IFR5cGVFcnJvcihcbiAgICAgICAgaW5wdXQgKyAnIGlzIG5vdCBhIHN0cmluZywgb3IgYW4gZWxlbWVudC9kb2N1bWVudC9mcmFnbWVudCBub2RlLidcbiAgICAgIClcbiAgICB9XG5cbiAgICBpZiAoaW5wdXQgPT09ICcnKSByZXR1cm4gJydcblxuICAgIHZhciBvdXRwdXQgPSBwcm9jZXNzLmNhbGwodGhpcywgbmV3IFJvb3ROb2RlKGlucHV0LCB0aGlzLm9wdGlvbnMpKTtcbiAgICByZXR1cm4gcG9zdFByb2Nlc3MuY2FsbCh0aGlzLCBvdXRwdXQpXG4gIH0sXG5cbiAgLyoqXG4gICAqIEFkZCBvbmUgb3IgbW9yZSBwbHVnaW5zXG4gICAqIEBwdWJsaWNcbiAgICogQHBhcmFtIHtGdW5jdGlvbnxBcnJheX0gcGx1Z2luIFRoZSBwbHVnaW4gb3IgYXJyYXkgb2YgcGx1Z2lucyB0byBhZGRcbiAgICogQHJldHVybnMgVGhlIFR1cm5kb3duIGluc3RhbmNlIGZvciBjaGFpbmluZ1xuICAgKiBAdHlwZSBPYmplY3RcbiAgICovXG5cbiAgdXNlOiBmdW5jdGlvbiAocGx1Z2luKSB7XG4gICAgaWYgKEFycmF5LmlzQXJyYXkocGx1Z2luKSkge1xuICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBwbHVnaW4ubGVuZ3RoOyBpKyspIHRoaXMudXNlKHBsdWdpbltpXSk7XG4gICAgfSBlbHNlIGlmICh0eXBlb2YgcGx1Z2luID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBwbHVnaW4odGhpcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRocm93IG5ldyBUeXBlRXJyb3IoJ3BsdWdpbiBtdXN0IGJlIGEgRnVuY3Rpb24gb3IgYW4gQXJyYXkgb2YgRnVuY3Rpb25zJylcbiAgICB9XG4gICAgcmV0dXJuIHRoaXNcbiAgfSxcblxuICAvKipcbiAgICogQWRkcyBhIHJ1bGVcbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ30ga2V5IFRoZSB1bmlxdWUga2V5IG9mIHRoZSBydWxlXG4gICAqIEBwYXJhbSB7T2JqZWN0fSBydWxlIFRoZSBydWxlXG4gICAqIEByZXR1cm5zIFRoZSBUdXJuZG93biBpbnN0YW5jZSBmb3IgY2hhaW5pbmdcbiAgICogQHR5cGUgT2JqZWN0XG4gICAqL1xuXG4gIGFkZFJ1bGU6IGZ1bmN0aW9uIChrZXksIHJ1bGUpIHtcbiAgICB0aGlzLnJ1bGVzLmFkZChrZXksIHJ1bGUpO1xuICAgIHJldHVybiB0aGlzXG4gIH0sXG5cbiAgLyoqXG4gICAqIEtlZXAgYSBub2RlIChhcyBIVE1MKSB0aGF0IG1hdGNoZXMgdGhlIGZpbHRlclxuICAgKiBAcHVibGljXG4gICAqIEBwYXJhbSB7U3RyaW5nfEFycmF5fEZ1bmN0aW9ufSBmaWx0ZXIgVGhlIHVuaXF1ZSBrZXkgb2YgdGhlIHJ1bGVcbiAgICogQHJldHVybnMgVGhlIFR1cm5kb3duIGluc3RhbmNlIGZvciBjaGFpbmluZ1xuICAgKiBAdHlwZSBPYmplY3RcbiAgICovXG5cbiAga2VlcDogZnVuY3Rpb24gKGZpbHRlcikge1xuICAgIHRoaXMucnVsZXMua2VlcChmaWx0ZXIpO1xuICAgIHJldHVybiB0aGlzXG4gIH0sXG5cbiAgLyoqXG4gICAqIFJlbW92ZSBhIG5vZGUgdGhhdCBtYXRjaGVzIHRoZSBmaWx0ZXJcbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ3xBcnJheXxGdW5jdGlvbn0gZmlsdGVyIFRoZSB1bmlxdWUga2V5IG9mIHRoZSBydWxlXG4gICAqIEByZXR1cm5zIFRoZSBUdXJuZG93biBpbnN0YW5jZSBmb3IgY2hhaW5pbmdcbiAgICogQHR5cGUgT2JqZWN0XG4gICAqL1xuXG4gIHJlbW92ZTogZnVuY3Rpb24gKGZpbHRlcikge1xuICAgIHRoaXMucnVsZXMucmVtb3ZlKGZpbHRlcik7XG4gICAgcmV0dXJuIHRoaXNcbiAgfSxcblxuICAvKipcbiAgICogRXNjYXBlcyBNYXJrZG93biBzeW50YXhcbiAgICogQHB1YmxpY1xuICAgKiBAcGFyYW0ge1N0cmluZ30gc3RyaW5nIFRoZSBzdHJpbmcgdG8gZXNjYXBlXG4gICAqIEByZXR1cm5zIEEgc3RyaW5nIHdpdGggTWFya2Rvd24gc3ludGF4IGVzY2FwZWRcbiAgICogQHR5cGUgU3RyaW5nXG4gICAqL1xuXG4gIGVzY2FwZTogZnVuY3Rpb24gKHN0cmluZykge1xuICAgIHJldHVybiBlc2NhcGVzLnJlZHVjZShmdW5jdGlvbiAoYWNjdW11bGF0b3IsIGVzY2FwZSkge1xuICAgICAgcmV0dXJuIGFjY3VtdWxhdG9yLnJlcGxhY2UoZXNjYXBlWzBdLCBlc2NhcGVbMV0pXG4gICAgfSwgc3RyaW5nKVxuICB9XG59O1xuXG4vKipcbiAqIFJlZHVjZXMgYSBET00gbm9kZSBkb3duIHRvIGl0cyBNYXJrZG93biBzdHJpbmcgZXF1aXZhbGVudFxuICogQHByaXZhdGVcbiAqIEBwYXJhbSB7SFRNTEVsZW1lbnR9IHBhcmVudE5vZGUgVGhlIG5vZGUgdG8gY29udmVydFxuICogQHJldHVybnMgQSBNYXJrZG93biByZXByZXNlbnRhdGlvbiBvZiB0aGUgbm9kZVxuICogQHR5cGUgU3RyaW5nXG4gKi9cblxuZnVuY3Rpb24gcHJvY2VzcyAocGFyZW50Tm9kZSkge1xuICB2YXIgc2VsZiA9IHRoaXM7XG4gIHJldHVybiByZWR1Y2UuY2FsbChwYXJlbnROb2RlLmNoaWxkTm9kZXMsIGZ1bmN0aW9uIChvdXRwdXQsIG5vZGUpIHtcbiAgICBub2RlID0gbmV3IE5vZGUobm9kZSwgc2VsZi5vcHRpb25zKTtcblxuICAgIHZhciByZXBsYWNlbWVudCA9ICcnO1xuICAgIGlmIChub2RlLm5vZGVUeXBlID09PSAzKSB7XG4gICAgICByZXBsYWNlbWVudCA9IG5vZGUuaXNDb2RlID8gbm9kZS5ub2RlVmFsdWUgOiBzZWxmLmVzY2FwZShub2RlLm5vZGVWYWx1ZSk7XG4gICAgfSBlbHNlIGlmIChub2RlLm5vZGVUeXBlID09PSAxKSB7XG4gICAgICByZXBsYWNlbWVudCA9IHJlcGxhY2VtZW50Rm9yTm9kZS5jYWxsKHNlbGYsIG5vZGUpO1xuICAgIH1cblxuICAgIHJldHVybiBqb2luKG91dHB1dCwgcmVwbGFjZW1lbnQpXG4gIH0sICcnKVxufVxuXG4vKipcbiAqIEFwcGVuZHMgc3RyaW5ncyBhcyBlYWNoIHJ1bGUgcmVxdWlyZXMgYW5kIHRyaW1zIHRoZSBvdXRwdXRcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge1N0cmluZ30gb3V0cHV0IFRoZSBjb252ZXJzaW9uIG91dHB1dFxuICogQHJldHVybnMgQSB0cmltbWVkIHZlcnNpb24gb2YgdGhlIG91cHV0XG4gKiBAdHlwZSBTdHJpbmdcbiAqL1xuXG5mdW5jdGlvbiBwb3N0UHJvY2VzcyAob3V0cHV0KSB7XG4gIHZhciBzZWxmID0gdGhpcztcbiAgdGhpcy5ydWxlcy5mb3JFYWNoKGZ1bmN0aW9uIChydWxlKSB7XG4gICAgaWYgKHR5cGVvZiBydWxlLmFwcGVuZCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgb3V0cHV0ID0gam9pbihvdXRwdXQsIHJ1bGUuYXBwZW5kKHNlbGYub3B0aW9ucykpO1xuICAgIH1cbiAgfSk7XG5cbiAgcmV0dXJuIG91dHB1dC5yZXBsYWNlKC9eW1xcdFxcclxcbl0rLywgJycpLnJlcGxhY2UoL1tcXHRcXHJcXG5cXHNdKyQvLCAnJylcbn1cblxuLyoqXG4gKiBDb252ZXJ0cyBhbiBlbGVtZW50IG5vZGUgdG8gaXRzIE1hcmtkb3duIGVxdWl2YWxlbnRcbiAqIEBwcml2YXRlXG4gKiBAcGFyYW0ge0hUTUxFbGVtZW50fSBub2RlIFRoZSBub2RlIHRvIGNvbnZlcnRcbiAqIEByZXR1cm5zIEEgTWFya2Rvd24gcmVwcmVzZW50YXRpb24gb2YgdGhlIG5vZGVcbiAqIEB0eXBlIFN0cmluZ1xuICovXG5cbmZ1bmN0aW9uIHJlcGxhY2VtZW50Rm9yTm9kZSAobm9kZSkge1xuICB2YXIgcnVsZSA9IHRoaXMucnVsZXMuZm9yTm9kZShub2RlKTtcbiAgdmFyIGNvbnRlbnQgPSBwcm9jZXNzLmNhbGwodGhpcywgbm9kZSk7XG4gIHZhciB3aGl0ZXNwYWNlID0gbm9kZS5mbGFua2luZ1doaXRlc3BhY2U7XG4gIGlmICh3aGl0ZXNwYWNlLmxlYWRpbmcgfHwgd2hpdGVzcGFjZS50cmFpbGluZykgY29udGVudCA9IGNvbnRlbnQudHJpbSgpO1xuICByZXR1cm4gKFxuICAgIHdoaXRlc3BhY2UubGVhZGluZyArXG4gICAgcnVsZS5yZXBsYWNlbWVudChjb250ZW50LCBub2RlLCB0aGlzLm9wdGlvbnMpICtcbiAgICB3aGl0ZXNwYWNlLnRyYWlsaW5nXG4gIClcbn1cblxuLyoqXG4gKiBKb2lucyByZXBsYWNlbWVudCB0byB0aGUgY3VycmVudCBvdXRwdXQgd2l0aCBhcHByb3ByaWF0ZSBudW1iZXIgb2YgbmV3IGxpbmVzXG4gKiBAcHJpdmF0ZVxuICogQHBhcmFtIHtTdHJpbmd9IG91dHB1dCBUaGUgY3VycmVudCBjb252ZXJzaW9uIG91dHB1dFxuICogQHBhcmFtIHtTdHJpbmd9IHJlcGxhY2VtZW50IFRoZSBzdHJpbmcgdG8gYXBwZW5kIHRvIHRoZSBvdXRwdXRcbiAqIEByZXR1cm5zIEpvaW5lZCBvdXRwdXRcbiAqIEB0eXBlIFN0cmluZ1xuICovXG5cbmZ1bmN0aW9uIGpvaW4gKG91dHB1dCwgcmVwbGFjZW1lbnQpIHtcbiAgdmFyIHMxID0gdHJpbVRyYWlsaW5nTmV3bGluZXMob3V0cHV0KTtcbiAgdmFyIHMyID0gdHJpbUxlYWRpbmdOZXdsaW5lcyhyZXBsYWNlbWVudCk7XG4gIHZhciBubHMgPSBNYXRoLm1heChvdXRwdXQubGVuZ3RoIC0gczEubGVuZ3RoLCByZXBsYWNlbWVudC5sZW5ndGggLSBzMi5sZW5ndGgpO1xuICB2YXIgc2VwYXJhdG9yID0gJ1xcblxcbicuc3Vic3RyaW5nKDAsIG5scyk7XG5cbiAgcmV0dXJuIHMxICsgc2VwYXJhdG9yICsgczJcbn1cblxuLyoqXG4gKiBEZXRlcm1pbmVzIHdoZXRoZXIgYW4gaW5wdXQgY2FuIGJlIGNvbnZlcnRlZFxuICogQHByaXZhdGVcbiAqIEBwYXJhbSB7U3RyaW5nfEhUTUxFbGVtZW50fSBpbnB1dCBEZXNjcmliZSB0aGlzIHBhcmFtZXRlclxuICogQHJldHVybnMgRGVzY3JpYmUgd2hhdCBpdCByZXR1cm5zXG4gKiBAdHlwZSBTdHJpbmd8T2JqZWN0fEFycmF5fEJvb2xlYW58TnVtYmVyXG4gKi9cblxuZnVuY3Rpb24gY2FuQ29udmVydCAoaW5wdXQpIHtcbiAgcmV0dXJuIChcbiAgICBpbnB1dCAhPSBudWxsICYmIChcbiAgICAgIHR5cGVvZiBpbnB1dCA9PT0gJ3N0cmluZycgfHxcbiAgICAgIChpbnB1dC5ub2RlVHlwZSAmJiAoXG4gICAgICAgIGlucHV0Lm5vZGVUeXBlID09PSAxIHx8IGlucHV0Lm5vZGVUeXBlID09PSA5IHx8IGlucHV0Lm5vZGVUeXBlID09PSAxMVxuICAgICAgKSlcbiAgICApXG4gIClcbn1cblxuZXhwb3J0IGRlZmF1bHQgVHVybmRvd25TZXJ2aWNlO1xuIiwiLypcbiAqIENvcHlyaWdodCAoYykgMjAxMCBBcmM5MCBJbmNcbiAqXG4gKiBMaWNlbnNlZCB1bmRlciB0aGUgQXBhY2hlIExpY2Vuc2UsIFZlcnNpb24gMi4wICh0aGUgXCJMaWNlbnNlXCIpO1xuICogeW91IG1heSBub3QgdXNlIHRoaXMgZmlsZSBleGNlcHQgaW4gY29tcGxpYW5jZSB3aXRoIHRoZSBMaWNlbnNlLlxuICogWW91IG1heSBvYnRhaW4gYSBjb3B5IG9mIHRoZSBMaWNlbnNlIGF0XG4gKlxuICogICAgIGh0dHA6Ly93d3cuYXBhY2hlLm9yZy9saWNlbnNlcy9MSUNFTlNFLTIuMFxuICpcbiAqIFVubGVzcyByZXF1aXJlZCBieSBhcHBsaWNhYmxlIGxhdyBvciBhZ3JlZWQgdG8gaW4gd3JpdGluZywgc29mdHdhcmVcbiAqIGRpc3RyaWJ1dGVkIHVuZGVyIHRoZSBMaWNlbnNlIGlzIGRpc3RyaWJ1dGVkIG9uIGFuIFwiQVMgSVNcIiBCQVNJUyxcbiAqIFdJVEhPVVQgV0FSUkFOVElFUyBPUiBDT05ESVRJT05TIE9GIEFOWSBLSU5ELCBlaXRoZXIgZXhwcmVzcyBvciBpbXBsaWVkLlxuICogU2VlIHRoZSBMaWNlbnNlIGZvciB0aGUgc3BlY2lmaWMgbGFuZ3VhZ2UgZ292ZXJuaW5nIHBlcm1pc3Npb25zIGFuZFxuICogbGltaXRhdGlvbnMgdW5kZXIgdGhlIExpY2Vuc2UuXG4gKi9cblxuLypcbiAqIFRoaXMgY29kZSBpcyBoZWF2aWx5IGJhc2VkIG9uIEFyYzkwJ3MgcmVhZGFiaWxpdHkuanMgKDEuNy4xKSBzY3JpcHRcbiAqIGF2YWlsYWJsZSBhdDogaHR0cDovL2NvZGUuZ29vZ2xlLmNvbS9wL2FyYzkwbGFicy1yZWFkYWJpbGl0eVxuICovXG5cbi8qKlxuICogUHVibGljIGNvbnN0cnVjdG9yLlxuICogQHBhcmFtIHtIVE1MRG9jdW1lbnR9IGRvYyAgICAgVGhlIGRvY3VtZW50IHRvIHBhcnNlLlxuICogQHBhcmFtIHtPYmplY3R9ICAgICAgIG9wdGlvbnMgVGhlIG9wdGlvbnMgb2JqZWN0LlxuICovXG5mdW5jdGlvbiBSZWFkYWJpbGl0eShkb2MsIG9wdGlvbnMpIHtcbiAgLy8gSW4gc29tZSBvbGRlciB2ZXJzaW9ucywgcGVvcGxlIHBhc3NlZCBhIFVSSSBhcyB0aGUgZmlyc3QgYXJndW1lbnQuIENvcGU6XG4gIGlmIChvcHRpb25zICYmIG9wdGlvbnMuZG9jdW1lbnRFbGVtZW50KSB7XG4gICAgZG9jID0gb3B0aW9ucztcbiAgICBvcHRpb25zID0gYXJndW1lbnRzWzJdO1xuICB9IGVsc2UgaWYgKCFkb2MgfHwgIWRvYy5kb2N1bWVudEVsZW1lbnQpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoXG4gICAgICBcIkZpcnN0IGFyZ3VtZW50IHRvIFJlYWRhYmlsaXR5IGNvbnN0cnVjdG9yIHNob3VsZCBiZSBhIGRvY3VtZW50IG9iamVjdC5cIlxuICAgICk7XG4gIH1cbiAgb3B0aW9ucyA9IG9wdGlvbnMgfHwge307XG5cbiAgdGhpcy5fZG9jID0gZG9jO1xuICB0aGlzLl9kb2NKU0RPTVBhcnNlciA9IHRoaXMuX2RvYy5maXJzdENoaWxkLl9fSlNET01QYXJzZXJfXztcbiAgdGhpcy5fYXJ0aWNsZVRpdGxlID0gbnVsbDtcbiAgdGhpcy5fYXJ0aWNsZUJ5bGluZSA9IG51bGw7XG4gIHRoaXMuX2FydGljbGVEaXIgPSBudWxsO1xuICB0aGlzLl9hcnRpY2xlU2l0ZU5hbWUgPSBudWxsO1xuICB0aGlzLl9hdHRlbXB0cyA9IFtdO1xuICB0aGlzLl9tZXRhZGF0YSA9IHt9O1xuXG4gIC8vIENvbmZpZ3VyYWJsZSBvcHRpb25zXG4gIHRoaXMuX2RlYnVnID0gISFvcHRpb25zLmRlYnVnO1xuICB0aGlzLl9tYXhFbGVtc1RvUGFyc2UgPVxuICAgIG9wdGlvbnMubWF4RWxlbXNUb1BhcnNlIHx8IHRoaXMuREVGQVVMVF9NQVhfRUxFTVNfVE9fUEFSU0U7XG4gIHRoaXMuX25iVG9wQ2FuZGlkYXRlcyA9XG4gICAgb3B0aW9ucy5uYlRvcENhbmRpZGF0ZXMgfHwgdGhpcy5ERUZBVUxUX05fVE9QX0NBTkRJREFURVM7XG4gIHRoaXMuX2NoYXJUaHJlc2hvbGQgPSBvcHRpb25zLmNoYXJUaHJlc2hvbGQgfHwgdGhpcy5ERUZBVUxUX0NIQVJfVEhSRVNIT0xEO1xuICB0aGlzLl9jbGFzc2VzVG9QcmVzZXJ2ZSA9IHRoaXMuQ0xBU1NFU19UT19QUkVTRVJWRS5jb25jYXQoXG4gICAgb3B0aW9ucy5jbGFzc2VzVG9QcmVzZXJ2ZSB8fCBbXVxuICApO1xuICB0aGlzLl9rZWVwQ2xhc3NlcyA9ICEhb3B0aW9ucy5rZWVwQ2xhc3NlcztcbiAgdGhpcy5fc2VyaWFsaXplciA9XG4gICAgb3B0aW9ucy5zZXJpYWxpemVyIHx8XG4gICAgZnVuY3Rpb24gKGVsKSB7XG4gICAgICByZXR1cm4gZWwuaW5uZXJIVE1MO1xuICAgIH07XG4gIHRoaXMuX2Rpc2FibGVKU09OTEQgPSAhIW9wdGlvbnMuZGlzYWJsZUpTT05MRDtcbiAgdGhpcy5fYWxsb3dlZFZpZGVvUmVnZXggPSBvcHRpb25zLmFsbG93ZWRWaWRlb1JlZ2V4IHx8IHRoaXMuUkVHRVhQUy52aWRlb3M7XG4gIHRoaXMuX2xpbmtEZW5zaXR5TW9kaWZpZXIgPSBvcHRpb25zLmxpbmtEZW5zaXR5TW9kaWZpZXIgfHwgMDtcblxuICAvLyBTdGFydCB3aXRoIGFsbCBmbGFncyBzZXRcbiAgdGhpcy5fZmxhZ3MgPVxuICAgIHRoaXMuRkxBR19TVFJJUF9VTkxJS0VMWVMgfFxuICAgIHRoaXMuRkxBR19XRUlHSFRfQ0xBU1NFUyB8XG4gICAgdGhpcy5GTEFHX0NMRUFOX0NPTkRJVElPTkFMTFk7XG5cbiAgLy8gQ29udHJvbCB3aGV0aGVyIGxvZyBtZXNzYWdlcyBhcmUgc2VudCB0byB0aGUgY29uc29sZVxuICBpZiAodGhpcy5fZGVidWcpIHtcbiAgICBsZXQgbG9nTm9kZSA9IGZ1bmN0aW9uIChub2RlKSB7XG4gICAgICBpZiAobm9kZS5ub2RlVHlwZSA9PSBub2RlLlRFWFRfTk9ERSkge1xuICAgICAgICByZXR1cm4gYCR7bm9kZS5ub2RlTmFtZX0gKFwiJHtub2RlLnRleHRDb250ZW50fVwiKWA7XG4gICAgICB9XG4gICAgICBsZXQgYXR0clBhaXJzID0gQXJyYXkuZnJvbShub2RlLmF0dHJpYnV0ZXMgfHwgW10sIGZ1bmN0aW9uIChhdHRyKSB7XG4gICAgICAgIHJldHVybiBgJHthdHRyLm5hbWV9PVwiJHthdHRyLnZhbHVlfVwiYDtcbiAgICAgIH0pLmpvaW4oXCIgXCIpO1xuICAgICAgcmV0dXJuIGA8JHtub2RlLmxvY2FsTmFtZX0gJHthdHRyUGFpcnN9PmA7XG4gICAgfTtcbiAgICB0aGlzLmxvZyA9IGZ1bmN0aW9uICgpIHtcbiAgICAgIGlmICh0eXBlb2YgY29uc29sZSAhPT0gXCJ1bmRlZmluZWRcIikge1xuICAgICAgICBsZXQgYXJncyA9IEFycmF5LmZyb20oYXJndW1lbnRzLCBhcmcgPT4ge1xuICAgICAgICAgIGlmIChhcmcgJiYgYXJnLm5vZGVUeXBlID09IHRoaXMuRUxFTUVOVF9OT0RFKSB7XG4gICAgICAgICAgICByZXR1cm4gbG9nTm9kZShhcmcpO1xuICAgICAgICAgIH1cbiAgICAgICAgICByZXR1cm4gYXJnO1xuICAgICAgICB9KTtcbiAgICAgICAgYXJncy51bnNoaWZ0KFwiUmVhZGVyOiAoUmVhZGFiaWxpdHkpXCIpO1xuICAgICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tY29uc29sZVxuICAgICAgICBjb25zb2xlLmxvZyguLi5hcmdzKTtcbiAgICAgIH0gZWxzZSBpZiAodHlwZW9mIGR1bXAgIT09IFwidW5kZWZpbmVkXCIpIHtcbiAgICAgICAgLyogZ2xvYmFsIGR1bXAgKi9cbiAgICAgICAgdmFyIG1zZyA9IEFycmF5LnByb3RvdHlwZS5tYXBcbiAgICAgICAgICAuY2FsbChhcmd1bWVudHMsIGZ1bmN0aW9uICh4KSB7XG4gICAgICAgICAgICByZXR1cm4geCAmJiB4Lm5vZGVOYW1lID8gbG9nTm9kZSh4KSA6IHg7XG4gICAgICAgICAgfSlcbiAgICAgICAgICAuam9pbihcIiBcIik7XG4gICAgICAgIGR1bXAoXCJSZWFkZXI6IChSZWFkYWJpbGl0eSkgXCIgKyBtc2cgKyBcIlxcblwiKTtcbiAgICAgIH1cbiAgICB9O1xuICB9IGVsc2Uge1xuICAgIHRoaXMubG9nID0gZnVuY3Rpb24gKCkge307XG4gIH1cbn1cblxuUmVhZGFiaWxpdHkucHJvdG90eXBlID0ge1xuICBGTEFHX1NUUklQX1VOTElLRUxZUzogMHgxLFxuICBGTEFHX1dFSUdIVF9DTEFTU0VTOiAweDIsXG4gIEZMQUdfQ0xFQU5fQ09ORElUSU9OQUxMWTogMHg0LFxuXG4gIC8vIGh0dHBzOi8vZGV2ZWxvcGVyLm1vemlsbGEub3JnL2VuLVVTL2RvY3MvV2ViL0FQSS9Ob2RlL25vZGVUeXBlXG4gIEVMRU1FTlRfTk9ERTogMSxcbiAgVEVYVF9OT0RFOiAzLFxuXG4gIC8vIE1heCBudW1iZXIgb2Ygbm9kZXMgc3VwcG9ydGVkIGJ5IHRoaXMgcGFyc2VyLiBEZWZhdWx0OiAwIChubyBsaW1pdClcbiAgREVGQVVMVF9NQVhfRUxFTVNfVE9fUEFSU0U6IDAsXG5cbiAgLy8gVGhlIG51bWJlciBvZiB0b3AgY2FuZGlkYXRlcyB0byBjb25zaWRlciB3aGVuIGFuYWx5c2luZyBob3dcbiAgLy8gdGlnaHQgdGhlIGNvbXBldGl0aW9uIGlzIGFtb25nIGNhbmRpZGF0ZXMuXG4gIERFRkFVTFRfTl9UT1BfQ0FORElEQVRFUzogNSxcblxuICAvLyBFbGVtZW50IHRhZ3MgdG8gc2NvcmUgYnkgZGVmYXVsdC5cbiAgREVGQVVMVF9UQUdTX1RPX1NDT1JFOiBcInNlY3Rpb24saDIsaDMsaDQsaDUsaDYscCx0ZCxwcmVcIlxuICAgIC50b1VwcGVyQ2FzZSgpXG4gICAgLnNwbGl0KFwiLFwiKSxcblxuICAvLyBUaGUgZGVmYXVsdCBudW1iZXIgb2YgY2hhcnMgYW4gYXJ0aWNsZSBtdXN0IGhhdmUgaW4gb3JkZXIgdG8gcmV0dXJuIGEgcmVzdWx0XG4gIERFRkFVTFRfQ0hBUl9USFJFU0hPTEQ6IDUwMCxcblxuICAvLyBBbGwgb2YgdGhlIHJlZ3VsYXIgZXhwcmVzc2lvbnMgaW4gdXNlIHdpdGhpbiByZWFkYWJpbGl0eS5cbiAgLy8gRGVmaW5lZCB1cCBoZXJlIHNvIHdlIGRvbid0IGluc3RhbnRpYXRlIHRoZW0gcmVwZWF0ZWRseSBpbiBsb29wcy5cbiAgUkVHRVhQUzoge1xuICAgIC8vIE5PVEU6IFRoZXNlIHR3byByZWd1bGFyIGV4cHJlc3Npb25zIGFyZSBkdXBsaWNhdGVkIGluXG4gICAgLy8gUmVhZGFiaWxpdHktcmVhZGVyYWJsZS5qcy4gUGxlYXNlIGtlZXAgYm90aCBjb3BpZXMgaW4gc3luYy5cbiAgICB1bmxpa2VseUNhbmRpZGF0ZXM6XG4gICAgICAvLWFkLXxhaTJodG1sfGJhbm5lcnxicmVhZGNydW1ic3xjb21ieHxjb21tZW50fGNvbW11bml0eXxjb3Zlci13cmFwfGRpc3F1c3xleHRyYXxmb290ZXJ8Z2RwcnxoZWFkZXJ8bGVnZW5kc3xtZW51fHJlbGF0ZWR8cmVtYXJrfHJlcGxpZXN8cnNzfHNob3V0Ym94fHNpZGViYXJ8c2t5c2NyYXBlcnxzb2NpYWx8c3BvbnNvcnxzdXBwbGVtZW50YWx8YWQtYnJlYWt8YWdlZ2F0ZXxwYWdpbmF0aW9ufHBhZ2VyfHBvcHVwfHlvbS1yZW1vdGUvaSxcbiAgICBva01heWJlSXRzQUNhbmRpZGF0ZTogL2FuZHxhcnRpY2xlfGJvZHl8Y29sdW1ufGNvbnRlbnR8bWFpbnxzaGFkb3cvaSxcblxuICAgIHBvc2l0aXZlOlxuICAgICAgL2FydGljbGV8Ym9keXxjb250ZW50fGVudHJ5fGhlbnRyeXxoLWVudHJ5fG1haW58cGFnZXxwYWdpbmF0aW9ufHBvc3R8dGV4dHxibG9nfHN0b3J5L2ksXG4gICAgbmVnYXRpdmU6XG4gICAgICAvLWFkLXxoaWRkZW58XmhpZCR8IGhpZCR8IGhpZCB8XmhpZCB8YmFubmVyfGNvbWJ4fGNvbW1lbnR8Y29tLXxjb250YWN0fGZvb3RlcnxnZHByfG1hc3RoZWFkfG1lZGlhfG1ldGF8b3V0YnJhaW58cHJvbW98cmVsYXRlZHxzY3JvbGx8c2hhcmV8c2hvdXRib3h8c2lkZWJhcnxza3lzY3JhcGVyfHNwb25zb3J8c2hvcHBpbmd8dGFnc3x3aWRnZXQvaSxcbiAgICBleHRyYW5lb3VzOlxuICAgICAgL3ByaW50fGFyY2hpdmV8Y29tbWVudHxkaXNjdXNzfGVbXFwtXT9tYWlsfHNoYXJlfHJlcGx5fGFsbHxsb2dpbnxzaWdufHNpbmdsZXx1dGlsaXR5L2ksXG4gICAgYnlsaW5lOiAvYnlsaW5lfGF1dGhvcnxkYXRlbGluZXx3cml0dGVuYnl8cC1hdXRob3IvaSxcbiAgICByZXBsYWNlRm9udHM6IC88KFxcLz8pZm9udFtePl0qPi9naSxcbiAgICBub3JtYWxpemU6IC9cXHN7Mix9L2csXG4gICAgdmlkZW9zOlxuICAgICAgL1xcL1xcLyh3d3dcXC4pPygoZGFpbHltb3Rpb258eW91dHViZXx5b3V0dWJlLW5vY29va2llfHBsYXllclxcLnZpbWVvfHZcXC5xcSlcXC5jb218KGFyY2hpdmV8dXBsb2FkXFwud2lraW1lZGlhKVxcLm9yZ3xwbGF5ZXJcXC50d2l0Y2hcXC50dikvaSxcbiAgICBzaGFyZUVsZW1lbnRzOiAvKFxcYnxfKShzaGFyZXxzaGFyZWRhZGR5KShcXGJ8XykvaSxcbiAgICBuZXh0TGluazogLyhuZXh0fHdlaXRlcnxjb250aW51ZXw+KFteXFx8XXwkKXzCuyhbXlxcfF18JCkpL2ksXG4gICAgcHJldkxpbms6IC8ocHJldnxlYXJsfG9sZHxuZXd8PHzCqykvaSxcbiAgICB0b2tlbml6ZTogL1xcVysvZyxcbiAgICB3aGl0ZXNwYWNlOiAvXlxccyokLyxcbiAgICBoYXNDb250ZW50OiAvXFxTJC8sXG4gICAgaGFzaFVybDogL14jLisvLFxuICAgIHNyY3NldFVybDogLyhcXFMrKShcXHMrW1xcZC5dK1t4d10pPyhcXHMqKD86LHwkKSkvZyxcbiAgICBiNjREYXRhVXJsOiAvXmRhdGE6XFxzKihbXlxcczssXSspXFxzKjtcXHMqYmFzZTY0XFxzKiwvaSxcbiAgICAvLyBDb21tYXMgYXMgdXNlZCBpbiBMYXRpbiwgU2luZGhpLCBDaGluZXNlIGFuZCB2YXJpb3VzIG90aGVyIHNjcmlwdHMuXG4gICAgLy8gc2VlOiBodHRwczovL2VuLndpa2lwZWRpYS5vcmcvd2lraS9Db21tYSNDb21tYV92YXJpYW50c1xuICAgIGNvbW1hczogL1xcdTAwMkN8XFx1MDYwQ3xcXHVGRTUwfFxcdUZFMTB8XFx1RkUxMXxcXHUyRTQxfFxcdTJFMzR8XFx1MkUzMnxcXHVGRjBDL2csXG4gICAgLy8gU2VlOiBodHRwczovL3NjaGVtYS5vcmcvQXJ0aWNsZVxuICAgIGpzb25MZEFydGljbGVUeXBlczpcbiAgICAgIC9eQXJ0aWNsZXxBZHZlcnRpc2VyQ29udGVudEFydGljbGV8TmV3c0FydGljbGV8QW5hbHlzaXNOZXdzQXJ0aWNsZXxBc2tQdWJsaWNOZXdzQXJ0aWNsZXxCYWNrZ3JvdW5kTmV3c0FydGljbGV8T3Bpbmlvbk5ld3NBcnRpY2xlfFJlcG9ydGFnZU5ld3NBcnRpY2xlfFJldmlld05ld3NBcnRpY2xlfFJlcG9ydHxTYXRpcmljYWxBcnRpY2xlfFNjaG9sYXJseUFydGljbGV8TWVkaWNhbFNjaG9sYXJseUFydGljbGV8U29jaWFsTWVkaWFQb3N0aW5nfEJsb2dQb3N0aW5nfExpdmVCbG9nUG9zdGluZ3xEaXNjdXNzaW9uRm9ydW1Qb3N0aW5nfFRlY2hBcnRpY2xlfEFQSVJlZmVyZW5jZSQvLFxuICAgIC8vIHVzZWQgdG8gc2VlIGlmIGEgbm9kZSdzIGNvbnRlbnQgbWF0Y2hlcyB3b3JkcyBjb21tb25seSB1c2VkIGZvciBhZCBibG9ja3Mgb3IgbG9hZGluZyBpbmRpY2F0b3JzXG4gICAgYWRXb3JkczpcbiAgICAgIC9eKGFkKHZlcnRpc2luZ3x2ZXJ0aXNlbWVudCk/fHB1YihsaWNpdMOpKT98d2VyYih1bmcpP3zlub/lkYp80KDQtdC60LvQsNC80LB8QW51bmNpbykkL2l1LFxuICAgIGxvYWRpbmdXb3JkczpcbiAgICAgIC9eKChsb2FkaW5nfOato+WcqOWKoOi9vXzQl9Cw0LPRgNGD0LfQutCwfGNoYXJnZW1lbnR8Y2FyZ2FuZG8pKOKApnxcXC5cXC5cXC4pPykkL2l1LFxuICB9LFxuXG4gIFVOTElLRUxZX1JPTEVTOiBbXG4gICAgXCJtZW51XCIsXG4gICAgXCJtZW51YmFyXCIsXG4gICAgXCJjb21wbGVtZW50YXJ5XCIsXG4gICAgXCJuYXZpZ2F0aW9uXCIsXG4gICAgXCJhbGVydFwiLFxuICAgIFwiYWxlcnRkaWFsb2dcIixcbiAgICBcImRpYWxvZ1wiLFxuICBdLFxuXG4gIERJVl9UT19QX0VMRU1TOiBuZXcgU2V0KFtcbiAgICBcIkJMT0NLUVVPVEVcIixcbiAgICBcIkRMXCIsXG4gICAgXCJESVZcIixcbiAgICBcIklNR1wiLFxuICAgIFwiT0xcIixcbiAgICBcIlBcIixcbiAgICBcIlBSRVwiLFxuICAgIFwiVEFCTEVcIixcbiAgICBcIlVMXCIsXG4gIF0pLFxuXG4gIEFMVEVSX1RPX0RJVl9FWENFUFRJT05TOiBbXCJESVZcIiwgXCJBUlRJQ0xFXCIsIFwiU0VDVElPTlwiLCBcIlBcIiwgXCJPTFwiLCBcIlVMXCJdLFxuXG4gIFBSRVNFTlRBVElPTkFMX0FUVFJJQlVURVM6IFtcbiAgICBcImFsaWduXCIsXG4gICAgXCJiYWNrZ3JvdW5kXCIsXG4gICAgXCJiZ2NvbG9yXCIsXG4gICAgXCJib3JkZXJcIixcbiAgICBcImNlbGxwYWRkaW5nXCIsXG4gICAgXCJjZWxsc3BhY2luZ1wiLFxuICAgIFwiZnJhbWVcIixcbiAgICBcImhzcGFjZVwiLFxuICAgIFwicnVsZXNcIixcbiAgICBcInN0eWxlXCIsXG4gICAgXCJ2YWxpZ25cIixcbiAgICBcInZzcGFjZVwiLFxuICBdLFxuXG4gIERFUFJFQ0FURURfU0laRV9BVFRSSUJVVEVfRUxFTVM6IFtcIlRBQkxFXCIsIFwiVEhcIiwgXCJURFwiLCBcIkhSXCIsIFwiUFJFXCJdLFxuXG4gIC8vIFRoZSBjb21tZW50ZWQgb3V0IGVsZW1lbnRzIHF1YWxpZnkgYXMgcGhyYXNpbmcgY29udGVudCBidXQgdGVuZCB0byBiZVxuICAvLyByZW1vdmVkIGJ5IHJlYWRhYmlsaXR5IHdoZW4gcHV0IGludG8gcGFyYWdyYXBocywgc28gd2UgaWdub3JlIHRoZW0gaGVyZS5cbiAgUEhSQVNJTkdfRUxFTVM6IFtcbiAgICAvLyBcIkNBTlZBU1wiLCBcIklGUkFNRVwiLCBcIlNWR1wiLCBcIlZJREVPXCIsXG4gICAgXCJBQkJSXCIsXG4gICAgXCJBVURJT1wiLFxuICAgIFwiQlwiLFxuICAgIFwiQkRPXCIsXG4gICAgXCJCUlwiLFxuICAgIFwiQlVUVE9OXCIsXG4gICAgXCJDSVRFXCIsXG4gICAgXCJDT0RFXCIsXG4gICAgXCJEQVRBXCIsXG4gICAgXCJEQVRBTElTVFwiLFxuICAgIFwiREZOXCIsXG4gICAgXCJFTVwiLFxuICAgIFwiRU1CRURcIixcbiAgICBcIklcIixcbiAgICBcIklNR1wiLFxuICAgIFwiSU5QVVRcIixcbiAgICBcIktCRFwiLFxuICAgIFwiTEFCRUxcIixcbiAgICBcIk1BUktcIixcbiAgICBcIk1BVEhcIixcbiAgICBcIk1FVEVSXCIsXG4gICAgXCJOT1NDUklQVFwiLFxuICAgIFwiT0JKRUNUXCIsXG4gICAgXCJPVVRQVVRcIixcbiAgICBcIlBST0dSRVNTXCIsXG4gICAgXCJRXCIsXG4gICAgXCJSVUJZXCIsXG4gICAgXCJTQU1QXCIsXG4gICAgXCJTQ1JJUFRcIixcbiAgICBcIlNFTEVDVFwiLFxuICAgIFwiU01BTExcIixcbiAgICBcIlNQQU5cIixcbiAgICBcIlNUUk9OR1wiLFxuICAgIFwiU1VCXCIsXG4gICAgXCJTVVBcIixcbiAgICBcIlRFWFRBUkVBXCIsXG4gICAgXCJUSU1FXCIsXG4gICAgXCJWQVJcIixcbiAgICBcIldCUlwiLFxuICBdLFxuXG4gIC8vIFRoZXNlIGFyZSB0aGUgY2xhc3NlcyB0aGF0IHJlYWRhYmlsaXR5IHNldHMgaXRzZWxmLlxuICBDTEFTU0VTX1RPX1BSRVNFUlZFOiBbXCJwYWdlXCJdLFxuXG4gIC8vIFRoZXNlIGFyZSB0aGUgbGlzdCBvZiBIVE1MIGVudGl0aWVzIHRoYXQgbmVlZCB0byBiZSBlc2NhcGVkLlxuICBIVE1MX0VTQ0FQRV9NQVA6IHtcbiAgICBsdDogXCI8XCIsXG4gICAgZ3Q6IFwiPlwiLFxuICAgIGFtcDogXCImXCIsXG4gICAgcXVvdDogJ1wiJyxcbiAgICBhcG9zOiBcIidcIixcbiAgfSxcblxuICAvKipcbiAgICogUnVuIGFueSBwb3N0LXByb2Nlc3MgbW9kaWZpY2F0aW9ucyB0byBhcnRpY2xlIGNvbnRlbnQgYXMgbmVjZXNzYXJ5LlxuICAgKlxuICAgKiBAcGFyYW0gRWxlbWVudFxuICAgKiBAcmV0dXJuIHZvaWRcbiAgICoqL1xuICBfcG9zdFByb2Nlc3NDb250ZW50KGFydGljbGVDb250ZW50KSB7XG4gICAgLy8gUmVhZGFiaWxpdHkgY2Fubm90IG9wZW4gcmVsYXRpdmUgdXJpcyBzbyB3ZSBjb252ZXJ0IHRoZW0gdG8gYWJzb2x1dGUgdXJpcy5cbiAgICB0aGlzLl9maXhSZWxhdGl2ZVVyaXMoYXJ0aWNsZUNvbnRlbnQpO1xuXG4gICAgdGhpcy5fc2ltcGxpZnlOZXN0ZWRFbGVtZW50cyhhcnRpY2xlQ29udGVudCk7XG5cbiAgICBpZiAoIXRoaXMuX2tlZXBDbGFzc2VzKSB7XG4gICAgICAvLyBSZW1vdmUgY2xhc3Nlcy5cbiAgICAgIHRoaXMuX2NsZWFuQ2xhc3NlcyhhcnRpY2xlQ29udGVudCk7XG4gICAgfVxuICB9LFxuXG4gIC8qKlxuICAgKiBJdGVyYXRlcyBvdmVyIGEgTm9kZUxpc3QsIGNhbGxzIGBmaWx0ZXJGbmAgZm9yIGVhY2ggbm9kZSBhbmQgcmVtb3ZlcyBub2RlXG4gICAqIGlmIGZ1bmN0aW9uIHJldHVybmVkIGB0cnVlYC5cbiAgICpcbiAgICogSWYgZnVuY3Rpb24gaXMgbm90IHBhc3NlZCwgcmVtb3ZlcyBhbGwgdGhlIG5vZGVzIGluIG5vZGUgbGlzdC5cbiAgICpcbiAgICogQHBhcmFtIE5vZGVMaXN0IG5vZGVMaXN0IFRoZSBub2RlcyB0byBvcGVyYXRlIG9uXG4gICAqIEBwYXJhbSBGdW5jdGlvbiBmaWx0ZXJGbiB0aGUgZnVuY3Rpb24gdG8gdXNlIGFzIGEgZmlsdGVyXG4gICAqIEByZXR1cm4gdm9pZFxuICAgKi9cbiAgX3JlbW92ZU5vZGVzKG5vZGVMaXN0LCBmaWx0ZXJGbikge1xuICAgIC8vIEF2b2lkIGV2ZXIgb3BlcmF0aW5nIG9uIGxpdmUgbm9kZSBsaXN0cy5cbiAgICBpZiAodGhpcy5fZG9jSlNET01QYXJzZXIgJiYgbm9kZUxpc3QuX2lzTGl2ZU5vZGVMaXN0KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoXCJEbyBub3QgcGFzcyBsaXZlIG5vZGUgbGlzdHMgdG8gX3JlbW92ZU5vZGVzXCIpO1xuICAgIH1cbiAgICBmb3IgKHZhciBpID0gbm9kZUxpc3QubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIHZhciBub2RlID0gbm9kZUxpc3RbaV07XG4gICAgICB2YXIgcGFyZW50Tm9kZSA9IG5vZGUucGFyZW50Tm9kZTtcbiAgICAgIGlmIChwYXJlbnROb2RlKSB7XG4gICAgICAgIGlmICghZmlsdGVyRm4gfHwgZmlsdGVyRm4uY2FsbCh0aGlzLCBub2RlLCBpLCBub2RlTGlzdCkpIHtcbiAgICAgICAgICBwYXJlbnROb2RlLnJlbW92ZUNoaWxkKG5vZGUpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9LFxuXG4gIC8qKlxuICAgKiBJdGVyYXRlcyBvdmVyIGEgTm9kZUxpc3QsIGFuZCBjYWxscyBfc2V0Tm9kZVRhZyBmb3IgZWFjaCBub2RlLlxuICAgKlxuICAgKiBAcGFyYW0gTm9kZUxpc3Qgbm9kZUxpc3QgVGhlIG5vZGVzIHRvIG9wZXJhdGUgb25cbiAgICogQHBhcmFtIFN0cmluZyBuZXdUYWdOYW1lIHRoZSBuZXcgdGFnIG5hbWUgdG8gdXNlXG4gICAqIEByZXR1cm4gdm9pZFxuICAgKi9cbiAgX3JlcGxhY2VOb2RlVGFncyhub2RlTGlzdCwgbmV3VGFnTmFtZSkge1xuICAgIC8vIEF2b2lkIGV2ZXIgb3BlcmF0aW5nIG9uIGxpdmUgbm9kZSBsaXN0cy5cbiAgICBpZiAodGhpcy5fZG9jSlNET01QYXJzZXIgJiYgbm9kZUxpc3QuX2lzTGl2ZU5vZGVMaXN0KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoXCJEbyBub3QgcGFzcyBsaXZlIG5vZGUgbGlzdHMgdG8gX3JlcGxhY2VOb2RlVGFnc1wiKTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBub2RlIG9mIG5vZGVMaXN0KSB7XG4gICAgICB0aGlzLl9zZXROb2RlVGFnKG5vZGUsIG5ld1RhZ05hbWUpO1xuICAgIH1cbiAgfSxcblxuICAvKipcbiAgICogSXRlcmF0ZSBvdmVyIGEgTm9kZUxpc3QsIHdoaWNoIGRvZXNuJ3QgbmF0aXZlbHkgZnVsbHkgaW1wbGVtZW50IHRoZSBBcnJheVxuICAgKiBpbnRlcmZhY2UuXG4gICAqXG4gICAqIEZvciBjb252ZW5pZW5jZSwgdGhlIGN1cnJlbnQgb2JqZWN0IGNvbnRleHQgaXMgYXBwbGllZCB0byB0aGUgcHJvdmlkZWRcbiAgICogaXRlcmF0ZSBmdW5jdGlvbi5cbiAgICpcbiAgICogQHBhcmFtICBOb2RlTGlzdCBub2RlTGlzdCBUaGUgTm9kZUxpc3QuXG4gICAqIEBwYXJhbSAgRnVuY3Rpb24gZm4gICAgICAgVGhlIGl0ZXJhdGUgZnVuY3Rpb24uXG4gICAqIEByZXR1cm4gdm9pZFxuICAgKi9cbiAgX2ZvckVhY2hOb2RlKG5vZGVMaXN0LCBmbikge1xuICAgIEFycmF5LnByb3RvdHlwZS5mb3JFYWNoLmNhbGwobm9kZUxpc3QsIGZuLCB0aGlzKTtcbiAgfSxcblxuICAvKipcbiAgICogSXRlcmF0ZSBvdmVyIGEgTm9kZUxpc3QsIGFuZCByZXR1cm4gdGhlIGZpcnN0IG5vZGUgdGhhdCBwYXNzZXNcbiAgICogdGhlIHN1cHBsaWVkIHRlc3QgZnVuY3Rpb25cbiAgICpcbiAgICogRm9yIGNvbnZlbmllbmNlLCB0aGUgY3VycmVudCBvYmplY3QgY29udGV4dCBpcyBhcHBsaWVkIHRvIHRoZSBwcm92aWRlZFxuICAgKiB0ZXN0IGZ1bmN0aW9uLlxuICAgKlxuICAgKiBAcGFyYW0gIE5vZGVMaXN0IG5vZGVMaXN0IFRoZSBOb2RlTGlzdC5cbiAgICogQHBhcmFtICBGdW5jdGlvbiBmbiAgICAgICBUaGUgdGVzdCBmdW5jdGlvbi5cbiAgICogQHJldHVybiB2b2lkXG4gICAqL1xuICBfZmluZE5vZGUobm9kZUxpc3QsIGZuKSB7XG4gICAgcmV0dXJuIEFycmF5LnByb3RvdHlwZS5maW5kLmNhbGwobm9kZUxpc3QsIGZuLCB0aGlzKTtcbiAgfSxcblxuICAvKipcbiAgICogSXRlcmF0ZSBvdmVyIGEgTm9kZUxpc3QsIHJldHVybiB0cnVlIGlmIGFueSBvZiB0aGUgcHJvdmlkZWQgaXRlcmF0ZVxuICAgKiBmdW5jdGlvbiBjYWxscyByZXR1cm5zIHRydWUsIGZhbHNlIG90aGVyd2lzZS5cbiAgICpcbiAgICogRm9yIGNvbnZlbmllbmNlLCB0aGUgY3VycmVudCBvYmplY3QgY29udGV4dCBpcyBhcHBsaWVkIHRvIHRoZVxuICAgKiBwcm92aWRlZCBpdGVyYXRlIGZ1bmN0aW9uLlxuICAgKlxuICAgKiBAcGFyYW0gIE5vZGVMaXN0IG5vZGVMaXN0IFRoZSBOb2RlTGlzdC5cbiAgICogQHBhcmFtICBGdW5jdGlvbiBmbiAgICAgICBUaGUgaXRlcmF0ZSBmdW5jdGlvbi5cbiAgICogQHJldHVybiBCb29sZWFuXG4gICAqL1xuICBfc29tZU5vZGUobm9kZUxpc3QsIGZuKSB7XG4gICAgcmV0dXJuIEFycmF5LnByb3RvdHlwZS5zb21lLmNhbGwobm9kZUxpc3QsIGZuLCB0aGlzKTtcbiAgfSxcblxuICAvKipcbiAgICogSXRlcmF0ZSBvdmVyIGEgTm9kZUxpc3QsIHJldHVybiB0cnVlIGlmIGFsbCBvZiB0aGUgcHJvdmlkZWQgaXRlcmF0ZVxuICAgKiBmdW5jdGlvbiBjYWxscyByZXR1cm4gdHJ1ZSwgZmFsc2Ugb3RoZXJ3aXNlLlxuICAgKlxuICAgKiBGb3IgY29udmVuaWVuY2UsIHRoZSBjdXJyZW50IG9iamVjdCBjb250ZXh0IGlzIGFwcGxpZWQgdG8gdGhlXG4gICAqIHByb3ZpZGVkIGl0ZXJhdGUgZnVuY3Rpb24uXG4gICAqXG4gICAqIEBwYXJhbSAgTm9kZUxpc3Qgbm9kZUxpc3QgVGhlIE5vZGVMaXN0LlxuICAgKiBAcGFyYW0gIEZ1bmN0aW9uIGZuICAgICAgIFRoZSBpdGVyYXRlIGZ1bmN0aW9uLlxuICAgKiBAcmV0dXJuIEJvb2xlYW5cbiAgICovXG4gIF9ldmVyeU5vZGUobm9kZUxpc3QsIGZuKSB7XG4gICAgcmV0dXJuIEFycmF5LnByb3RvdHlwZS5ldmVyeS5jYWxsKG5vZGVMaXN0LCBmbiwgdGhpcyk7XG4gIH0sXG5cbiAgX2dldEFsbE5vZGVzV2l0aFRhZyhub2RlLCB0YWdOYW1lcykge1xuICAgIGlmIChub2RlLnF1ZXJ5U2VsZWN0b3JBbGwpIHtcbiAgICAgIHJldHVybiBub2RlLnF1ZXJ5U2VsZWN0b3JBbGwodGFnTmFtZXMuam9pbihcIixcIikpO1xuICAgIH1cbiAgICByZXR1cm4gW10uY29uY2F0LmFwcGx5KFxuICAgICAgW10sXG4gICAgICB0YWdOYW1lcy5tYXAoZnVuY3Rpb24gKHRhZykge1xuICAgICAgICB2YXIgY29sbGVjdGlvbiA9IG5vZGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUodGFnKTtcbiAgICAgICAgcmV0dXJuIEFycmF5LmlzQXJyYXkoY29sbGVjdGlvbikgPyBjb2xsZWN0aW9uIDogQXJyYXkuZnJvbShjb2xsZWN0aW9uKTtcbiAgICAgIH0pXG4gICAgKTtcbiAgfSxcblxuICAvKipcbiAgICogUmVtb3ZlcyB0aGUgY2xhc3M9XCJcIiBhdHRyaWJ1dGUgZnJvbSBldmVyeSBlbGVtZW50IGluIHRoZSBnaXZlblxuICAgKiBzdWJ0cmVlLCBleGNlcHQgdGhvc2UgdGhhdCBtYXRjaCBDTEFTU0VTX1RPX1BSRVNFUlZFIGFuZFxuICAgKiB0aGUgY2xhc3Nlc1RvUHJlc2VydmUgYXJyYXkgZnJvbSB0aGUgb3B0aW9ucyBvYmplY3QuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEByZXR1cm4gdm9pZFxuICAgKi9cbiAgX2NsZWFuQ2xhc3Nlcyhub2RlKSB7XG4gICAgdmFyIGNsYXNzZXNUb1ByZXNlcnZlID0gdGhpcy5fY2xhc3Nlc1RvUHJlc2VydmU7XG4gICAgdmFyIGNsYXNzTmFtZSA9IChub2RlLmdldEF0dHJpYnV0ZShcImNsYXNzXCIpIHx8IFwiXCIpXG4gICAgICAuc3BsaXQoL1xccysvKVxuICAgICAgLmZpbHRlcihjbHMgPT4gY2xhc3Nlc1RvUHJlc2VydmUuaW5jbHVkZXMoY2xzKSlcbiAgICAgIC5qb2luKFwiIFwiKTtcblxuICAgIGlmIChjbGFzc05hbWUpIHtcbiAgICAgIG5vZGUuc2V0QXR0cmlidXRlKFwiY2xhc3NcIiwgY2xhc3NOYW1lKTtcbiAgICB9IGVsc2Uge1xuICAgICAgbm9kZS5yZW1vdmVBdHRyaWJ1dGUoXCJjbGFzc1wiKTtcbiAgICB9XG5cbiAgICBmb3IgKG5vZGUgPSBub2RlLmZpcnN0RWxlbWVudENoaWxkOyBub2RlOyBub2RlID0gbm9kZS5uZXh0RWxlbWVudFNpYmxpbmcpIHtcbiAgICAgIHRoaXMuX2NsZWFuQ2xhc3Nlcyhub2RlKTtcbiAgICB9XG4gIH0sXG5cbiAgLyoqXG4gICAqIFRlc3RzIHdoZXRoZXIgYSBzdHJpbmcgaXMgYSBVUkwgb3Igbm90LlxuICAgKlxuICAgKiBAcGFyYW0ge3N0cmluZ30gc3RyIFRoZSBzdHJpbmcgdG8gdGVzdFxuICAgKiBAcmV0dXJuIHtib29sZWFufSB0cnVlIGlmIHN0ciBpcyBhIFVSTCwgZmFsc2UgaWYgbm90XG4gICAqL1xuICBfaXNVcmwoc3RyKSB7XG4gICAgdHJ5IHtcbiAgICAgIG5ldyBVUkwoc3RyKTtcbiAgICAgIHJldHVybiB0cnVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgfSxcbiAgLyoqXG4gICAqIENvbnZlcnRzIGVhY2ggPGE+IGFuZCA8aW1nPiB1cmkgaW4gdGhlIGdpdmVuIGVsZW1lbnQgdG8gYW4gYWJzb2x1dGUgVVJJLFxuICAgKiBpZ25vcmluZyAjcmVmIFVSSXMuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEByZXR1cm4gdm9pZFxuICAgKi9cbiAgX2ZpeFJlbGF0aXZlVXJpcyhhcnRpY2xlQ29udGVudCkge1xuICAgIHZhciBiYXNlVVJJID0gdGhpcy5fZG9jLmJhc2VVUkk7XG4gICAgdmFyIGRvY3VtZW50VVJJID0gdGhpcy5fZG9jLmRvY3VtZW50VVJJO1xuICAgIGZ1bmN0aW9uIHRvQWJzb2x1dGVVUkkodXJpKSB7XG4gICAgICAvLyBMZWF2ZSBoYXNoIGxpbmtzIGFsb25lIGlmIHRoZSBiYXNlIFVSSSBtYXRjaGVzIHRoZSBkb2N1bWVudCBVUkk6XG4gICAgICBpZiAoYmFzZVVSSSA9PSBkb2N1bWVudFVSSSAmJiB1cmkuY2hhckF0KDApID09IFwiI1wiKSB7XG4gICAgICAgIHJldHVybiB1cmk7XG4gICAgICB9XG5cbiAgICAgIC8vIE90aGVyd2lzZSwgcmVzb2x2ZSBhZ2FpbnN0IGJhc2UgVVJJOlxuICAgICAgdHJ5IHtcbiAgICAgICAgcmV0dXJuIG5ldyBVUkwodXJpLCBiYXNlVVJJKS5ocmVmO1xuICAgICAgfSBjYXRjaCAoZXgpIHtcbiAgICAgICAgLy8gU29tZXRoaW5nIHdlbnQgd3JvbmcsIGp1c3QgcmV0dXJuIHRoZSBvcmlnaW5hbDpcbiAgICAgIH1cbiAgICAgIHJldHVybiB1cmk7XG4gICAgfVxuXG4gICAgdmFyIGxpbmtzID0gdGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGFydGljbGVDb250ZW50LCBbXCJhXCJdKTtcbiAgICB0aGlzLl9mb3JFYWNoTm9kZShsaW5rcywgZnVuY3Rpb24gKGxpbmspIHtcbiAgICAgIHZhciBocmVmID0gbGluay5nZXRBdHRyaWJ1dGUoXCJocmVmXCIpO1xuICAgICAgaWYgKGhyZWYpIHtcbiAgICAgICAgLy8gUmVtb3ZlIGxpbmtzIHdpdGggamF2YXNjcmlwdDogVVJJcywgc2luY2VcbiAgICAgICAgLy8gdGhleSB3b24ndCB3b3JrIGFmdGVyIHNjcmlwdHMgaGF2ZSBiZWVuIHJlbW92ZWQgZnJvbSB0aGUgcGFnZS5cbiAgICAgICAgaWYgKGhyZWYuaW5kZXhPZihcImphdmFzY3JpcHQ6XCIpID09PSAwKSB7XG4gICAgICAgICAgLy8gaWYgdGhlIGxpbmsgb25seSBjb250YWlucyBzaW1wbGUgdGV4dCBjb250ZW50LCBpdCBjYW4gYmUgY29udmVydGVkIHRvIGEgdGV4dCBub2RlXG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgbGluay5jaGlsZE5vZGVzLmxlbmd0aCA9PT0gMSAmJlxuICAgICAgICAgICAgbGluay5jaGlsZE5vZGVzWzBdLm5vZGVUeXBlID09PSB0aGlzLlRFWFRfTk9ERVxuICAgICAgICAgICkge1xuICAgICAgICAgICAgdmFyIHRleHQgPSB0aGlzLl9kb2MuY3JlYXRlVGV4dE5vZGUobGluay50ZXh0Q29udGVudCk7XG4gICAgICAgICAgICBsaW5rLnBhcmVudE5vZGUucmVwbGFjZUNoaWxkKHRleHQsIGxpbmspO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAvLyBpZiB0aGUgbGluayBoYXMgbXVsdGlwbGUgY2hpbGRyZW4sIHRoZXkgc2hvdWxkIGFsbCBiZSBwcmVzZXJ2ZWRcbiAgICAgICAgICAgIHZhciBjb250YWluZXIgPSB0aGlzLl9kb2MuY3JlYXRlRWxlbWVudChcInNwYW5cIik7XG4gICAgICAgICAgICB3aGlsZSAobGluay5maXJzdENoaWxkKSB7XG4gICAgICAgICAgICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChsaW5rLmZpcnN0Q2hpbGQpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgbGluay5wYXJlbnROb2RlLnJlcGxhY2VDaGlsZChjb250YWluZXIsIGxpbmspO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBsaW5rLnNldEF0dHJpYnV0ZShcImhyZWZcIiwgdG9BYnNvbHV0ZVVSSShocmVmKSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHZhciBtZWRpYXMgPSB0aGlzLl9nZXRBbGxOb2Rlc1dpdGhUYWcoYXJ0aWNsZUNvbnRlbnQsIFtcbiAgICAgIFwiaW1nXCIsXG4gICAgICBcInBpY3R1cmVcIixcbiAgICAgIFwiZmlndXJlXCIsXG4gICAgICBcInZpZGVvXCIsXG4gICAgICBcImF1ZGlvXCIsXG4gICAgICBcInNvdXJjZVwiLFxuICAgIF0pO1xuXG4gICAgdGhpcy5fZm9yRWFjaE5vZGUobWVkaWFzLCBmdW5jdGlvbiAobWVkaWEpIHtcbiAgICAgIHZhciBzcmMgPSBtZWRpYS5nZXRBdHRyaWJ1dGUoXCJzcmNcIik7XG4gICAgICB2YXIgcG9zdGVyID0gbWVkaWEuZ2V0QXR0cmlidXRlKFwicG9zdGVyXCIpO1xuICAgICAgdmFyIHNyY3NldCA9IG1lZGlhLmdldEF0dHJpYnV0ZShcInNyY3NldFwiKTtcblxuICAgICAgaWYgKHNyYykge1xuICAgICAgICBtZWRpYS5zZXRBdHRyaWJ1dGUoXCJzcmNcIiwgdG9BYnNvbHV0ZVVSSShzcmMpKTtcbiAgICAgIH1cblxuICAgICAgaWYgKHBvc3Rlcikge1xuICAgICAgICBtZWRpYS5zZXRBdHRyaWJ1dGUoXCJwb3N0ZXJcIiwgdG9BYnNvbHV0ZVVSSShwb3N0ZXIpKTtcbiAgICAgIH1cblxuICAgICAgaWYgKHNyY3NldCkge1xuICAgICAgICB2YXIgbmV3U3Jjc2V0ID0gc3Jjc2V0LnJlcGxhY2UoXG4gICAgICAgICAgdGhpcy5SRUdFWFBTLnNyY3NldFVybCxcbiAgICAgICAgICBmdW5jdGlvbiAoXywgcDEsIHAyLCBwMykge1xuICAgICAgICAgICAgcmV0dXJuIHRvQWJzb2x1dGVVUkkocDEpICsgKHAyIHx8IFwiXCIpICsgcDM7XG4gICAgICAgICAgfVxuICAgICAgICApO1xuXG4gICAgICAgIG1lZGlhLnNldEF0dHJpYnV0ZShcInNyY3NldFwiLCBuZXdTcmNzZXQpO1xuICAgICAgfVxuICAgIH0pO1xuICB9LFxuXG4gIF9zaW1wbGlmeU5lc3RlZEVsZW1lbnRzKGFydGljbGVDb250ZW50KSB7XG4gICAgdmFyIG5vZGUgPSBhcnRpY2xlQ29udGVudDtcblxuICAgIHdoaWxlIChub2RlKSB7XG4gICAgICBpZiAoXG4gICAgICAgIG5vZGUucGFyZW50Tm9kZSAmJlxuICAgICAgICBbXCJESVZcIiwgXCJTRUNUSU9OXCJdLmluY2x1ZGVzKG5vZGUudGFnTmFtZSkgJiZcbiAgICAgICAgIShub2RlLmlkICYmIG5vZGUuaWQuc3RhcnRzV2l0aChcInJlYWRhYmlsaXR5XCIpKVxuICAgICAgKSB7XG4gICAgICAgIGlmICh0aGlzLl9pc0VsZW1lbnRXaXRob3V0Q29udGVudChub2RlKSkge1xuICAgICAgICAgIG5vZGUgPSB0aGlzLl9yZW1vdmVBbmRHZXROZXh0KG5vZGUpO1xuICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9IGVsc2UgaWYgKFxuICAgICAgICAgIHRoaXMuX2hhc1NpbmdsZVRhZ0luc2lkZUVsZW1lbnQobm9kZSwgXCJESVZcIikgfHxcbiAgICAgICAgICB0aGlzLl9oYXNTaW5nbGVUYWdJbnNpZGVFbGVtZW50KG5vZGUsIFwiU0VDVElPTlwiKVxuICAgICAgICApIHtcbiAgICAgICAgICB2YXIgY2hpbGQgPSBub2RlLmNoaWxkcmVuWzBdO1xuICAgICAgICAgIGZvciAodmFyIGkgPSAwOyBpIDwgbm9kZS5hdHRyaWJ1dGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgICBjaGlsZC5zZXRBdHRyaWJ1dGVOb2RlKG5vZGUuYXR0cmlidXRlc1tpXS5jbG9uZU5vZGUoKSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIG5vZGUucGFyZW50Tm9kZS5yZXBsYWNlQ2hpbGQoY2hpbGQsIG5vZGUpO1xuICAgICAgICAgIG5vZGUgPSBjaGlsZDtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBub2RlID0gdGhpcy5fZ2V0TmV4dE5vZGUobm9kZSk7XG4gICAgfVxuICB9LFxuXG4gIC8qKlxuICAgKiBHZXQgdGhlIGFydGljbGUgdGl0bGUgYXMgYW4gSDEuXG4gICAqXG4gICAqIEByZXR1cm4gc3RyaW5nXG4gICAqKi9cbiAgX2dldEFydGljbGVUaXRsZSgpIHtcbiAgICB2YXIgZG9jID0gdGhpcy5fZG9jO1xuICAgIHZhciBjdXJUaXRsZSA9IFwiXCI7XG4gICAgdmFyIG9yaWdUaXRsZSA9IFwiXCI7XG5cbiAgICB0cnkge1xuICAgICAgY3VyVGl0bGUgPSBvcmlnVGl0bGUgPSBkb2MudGl0bGUudHJpbSgpO1xuXG4gICAgICAvLyBJZiB0aGV5IGhhZCBhbiBlbGVtZW50IHdpdGggaWQgXCJ0aXRsZVwiIGluIHRoZWlyIEhUTUxcbiAgICAgIGlmICh0eXBlb2YgY3VyVGl0bGUgIT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgY3VyVGl0bGUgPSBvcmlnVGl0bGUgPSB0aGlzLl9nZXRJbm5lclRleHQoXG4gICAgICAgICAgZG9jLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwidGl0bGVcIilbMF1cbiAgICAgICAgKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIChlKSB7XG4gICAgICAvKiBpZ25vcmUgZXhjZXB0aW9ucyBzZXR0aW5nIHRoZSB0aXRsZS4gKi9cbiAgICB9XG5cbiAgICB2YXIgdGl0bGVIYWRIaWVyYXJjaGljYWxTZXBhcmF0b3JzID0gZmFsc2U7XG4gICAgZnVuY3Rpb24gd29yZENvdW50KHN0cikge1xuICAgICAgcmV0dXJuIHN0ci5zcGxpdCgvXFxzKy8pLmxlbmd0aDtcbiAgICB9XG5cbiAgICAvLyBJZiB0aGVyZSdzIGEgc2VwYXJhdG9yIGluIHRoZSB0aXRsZSwgZmlyc3QgcmVtb3ZlIHRoZSBmaW5hbCBwYXJ0XG4gICAgaWYgKC8gW1xcfFxcLVxcXFxcXC8+wrtdIC8udGVzdChjdXJUaXRsZSkpIHtcbiAgICAgIHRpdGxlSGFkSGllcmFyY2hpY2FsU2VwYXJhdG9ycyA9IC8gW1xcXFxcXC8+wrtdIC8udGVzdChjdXJUaXRsZSk7XG4gICAgICBsZXQgYWxsU2VwYXJhdG9ycyA9IEFycmF5LmZyb20ob3JpZ1RpdGxlLm1hdGNoQWxsKC8gW1xcfFxcLVxcXFxcXC8+wrtdIC9naSkpO1xuICAgICAgY3VyVGl0bGUgPSBvcmlnVGl0bGUuc3Vic3RyaW5nKDAsIGFsbFNlcGFyYXRvcnMucG9wKCkuaW5kZXgpO1xuXG4gICAgICAvLyBJZiB0aGUgcmVzdWx0aW5nIHRpdGxlIGlzIHRvbyBzaG9ydCwgcmVtb3ZlIHRoZSBmaXJzdCBwYXJ0IGluc3RlYWQ6XG4gICAgICBpZiAod29yZENvdW50KGN1clRpdGxlKSA8IDMpIHtcbiAgICAgICAgY3VyVGl0bGUgPSBvcmlnVGl0bGUucmVwbGFjZSgvXlteXFx8XFwtXFxcXFxcLz7Cu10qW1xcfFxcLVxcXFxcXC8+wrtdL2dpLCBcIlwiKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGN1clRpdGxlLmluY2x1ZGVzKFwiOiBcIikpIHtcbiAgICAgIC8vIENoZWNrIGlmIHdlIGhhdmUgYW4gaGVhZGluZyBjb250YWluaW5nIHRoaXMgZXhhY3Qgc3RyaW5nLCBzbyB3ZVxuICAgICAgLy8gY291bGQgYXNzdW1lIGl0J3MgdGhlIGZ1bGwgdGl0bGUuXG4gICAgICB2YXIgaGVhZGluZ3MgPSB0aGlzLl9nZXRBbGxOb2Rlc1dpdGhUYWcoZG9jLCBbXCJoMVwiLCBcImgyXCJdKTtcbiAgICAgIHZhciB0cmltbWVkVGl0bGUgPSBjdXJUaXRsZS50cmltKCk7XG4gICAgICB2YXIgbWF0Y2ggPSB0aGlzLl9zb21lTm9kZShoZWFkaW5ncywgZnVuY3Rpb24gKGhlYWRpbmcpIHtcbiAgICAgICAgcmV0dXJuIGhlYWRpbmcudGV4dENvbnRlbnQudHJpbSgpID09PSB0cmltbWVkVGl0bGU7XG4gICAgICB9KTtcblxuICAgICAgLy8gSWYgd2UgZG9uJ3QsIGxldCdzIGV4dHJhY3QgdGhlIHRpdGxlIG91dCBvZiB0aGUgb3JpZ2luYWwgdGl0bGUgc3RyaW5nLlxuICAgICAgaWYgKCFtYXRjaCkge1xuICAgICAgICBjdXJUaXRsZSA9IG9yaWdUaXRsZS5zdWJzdHJpbmcob3JpZ1RpdGxlLmxhc3RJbmRleE9mKFwiOlwiKSArIDEpO1xuXG4gICAgICAgIC8vIElmIHRoZSB0aXRsZSBpcyBub3cgdG9vIHNob3J0LCB0cnkgdGhlIGZpcnN0IGNvbG9uIGluc3RlYWQ6XG4gICAgICAgIGlmICh3b3JkQ291bnQoY3VyVGl0bGUpIDwgMykge1xuICAgICAgICAgIGN1clRpdGxlID0gb3JpZ1RpdGxlLnN1YnN0cmluZyhvcmlnVGl0bGUuaW5kZXhPZihcIjpcIikgKyAxKTtcbiAgICAgICAgICAvLyBCdXQgaWYgd2UgaGF2ZSB0b28gbWFueSB3b3JkcyBiZWZvcmUgdGhlIGNvbG9uIHRoZXJlJ3Mgc29tZXRoaW5nIHdlaXJkXG4gICAgICAgICAgLy8gd2l0aCB0aGUgdGl0bGVzIGFuZCB0aGUgSCB0YWdzIHNvIGxldCdzIGp1c3QgdXNlIHRoZSBvcmlnaW5hbCB0aXRsZSBpbnN0ZWFkXG4gICAgICAgIH0gZWxzZSBpZiAod29yZENvdW50KG9yaWdUaXRsZS5zdWJzdHIoMCwgb3JpZ1RpdGxlLmluZGV4T2YoXCI6XCIpKSkgPiA1KSB7XG4gICAgICAgICAgY3VyVGl0bGUgPSBvcmlnVGl0bGU7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGN1clRpdGxlLmxlbmd0aCA+IDE1MCB8fCBjdXJUaXRsZS5sZW5ndGggPCAxNSkge1xuICAgICAgdmFyIGhPbmVzID0gZG9jLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwiaDFcIik7XG5cbiAgICAgIGlmIChoT25lcy5sZW5ndGggPT09IDEpIHtcbiAgICAgICAgY3VyVGl0bGUgPSB0aGlzLl9nZXRJbm5lclRleHQoaE9uZXNbMF0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIGN1clRpdGxlID0gY3VyVGl0bGUudHJpbSgpLnJlcGxhY2UodGhpcy5SRUdFWFBTLm5vcm1hbGl6ZSwgXCIgXCIpO1xuICAgIC8vIElmIHdlIG5vdyBoYXZlIDQgd29yZHMgb3IgZmV3ZXIgYXMgb3VyIHRpdGxlLCBhbmQgZWl0aGVyIG5vXG4gICAgLy8gJ2hpZXJhcmNoaWNhbCcgc2VwYXJhdG9ycyAoXFwsIC8sID4gb3IgwrspIHdlcmUgZm91bmQgaW4gdGhlIG9yaWdpbmFsXG4gICAgLy8gdGl0bGUgb3Igd2UgZGVjcmVhc2VkIHRoZSBudW1iZXIgb2Ygd29yZHMgYnkgbW9yZSB0aGFuIDEgd29yZCwgdXNlXG4gICAgLy8gdGhlIG9yaWdpbmFsIHRpdGxlLlxuICAgIHZhciBjdXJUaXRsZVdvcmRDb3VudCA9IHdvcmRDb3VudChjdXJUaXRsZSk7XG4gICAgaWYgKFxuICAgICAgY3VyVGl0bGVXb3JkQ291bnQgPD0gNCAmJlxuICAgICAgKCF0aXRsZUhhZEhpZXJhcmNoaWNhbFNlcGFyYXRvcnMgfHxcbiAgICAgICAgY3VyVGl0bGVXb3JkQ291bnQgIT1cbiAgICAgICAgICB3b3JkQ291bnQob3JpZ1RpdGxlLnJlcGxhY2UoL1tcXHxcXC1cXFxcXFwvPsK7XSsvZywgXCJcIikpIC0gMSlcbiAgICApIHtcbiAgICAgIGN1clRpdGxlID0gb3JpZ1RpdGxlO1xuICAgIH1cblxuICAgIHJldHVybiBjdXJUaXRsZTtcbiAgfSxcblxuICAvKipcbiAgICogUHJlcGFyZSB0aGUgSFRNTCBkb2N1bWVudCBmb3IgcmVhZGFiaWxpdHkgdG8gc2NyYXBlIGl0LlxuICAgKiBUaGlzIGluY2x1ZGVzIHRoaW5ncyBsaWtlIHN0cmlwcGluZyBqYXZhc2NyaXB0LCBDU1MsIGFuZCBoYW5kbGluZyB0ZXJyaWJsZSBtYXJrdXAuXG4gICAqXG4gICAqIEByZXR1cm4gdm9pZFxuICAgKiovXG4gIF9wcmVwRG9jdW1lbnQoKSB7XG4gICAgdmFyIGRvYyA9IHRoaXMuX2RvYztcblxuICAgIC8vIFJlbW92ZSBhbGwgc3R5bGUgdGFncyBpbiBoZWFkXG4gICAgdGhpcy5fcmVtb3ZlTm9kZXModGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGRvYywgW1wic3R5bGVcIl0pKTtcblxuICAgIGlmIChkb2MuYm9keSkge1xuICAgICAgdGhpcy5fcmVwbGFjZUJycyhkb2MuYm9keSk7XG4gICAgfVxuXG4gICAgdGhpcy5fcmVwbGFjZU5vZGVUYWdzKHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhkb2MsIFtcImZvbnRcIl0pLCBcIlNQQU5cIik7XG4gIH0sXG5cbiAgLyoqXG4gICAqIEZpbmRzIHRoZSBuZXh0IG5vZGUsIHN0YXJ0aW5nIGZyb20gdGhlIGdpdmVuIG5vZGUsIGFuZCBpZ25vcmluZ1xuICAgKiB3aGl0ZXNwYWNlIGluIGJldHdlZW4uIElmIHRoZSBnaXZlbiBub2RlIGlzIGFuIGVsZW1lbnQsIHRoZSBzYW1lIG5vZGUgaXNcbiAgICogcmV0dXJuZWQuXG4gICAqL1xuICBfbmV4dE5vZGUobm9kZSkge1xuICAgIHZhciBuZXh0ID0gbm9kZTtcbiAgICB3aGlsZSAoXG4gICAgICBuZXh0ICYmXG4gICAgICBuZXh0Lm5vZGVUeXBlICE9IHRoaXMuRUxFTUVOVF9OT0RFICYmXG4gICAgICB0aGlzLlJFR0VYUFMud2hpdGVzcGFjZS50ZXN0KG5leHQudGV4dENvbnRlbnQpXG4gICAgKSB7XG4gICAgICBuZXh0ID0gbmV4dC5uZXh0U2libGluZztcbiAgICB9XG4gICAgcmV0dXJuIG5leHQ7XG4gIH0sXG5cbiAgLyoqXG4gICAqIFJlcGxhY2VzIDIgb3IgbW9yZSBzdWNjZXNzaXZlIDxicj4gZWxlbWVudHMgd2l0aCBhIHNpbmdsZSA8cD4uXG4gICAqIFdoaXRlc3BhY2UgYmV0d2VlbiA8YnI+IGVsZW1lbnRzIGFyZSBpZ25vcmVkLiBGb3IgZXhhbXBsZTpcbiAgICogICA8ZGl2PmZvbzxicj5iYXI8YnI+IDxicj48YnI+YWJjPC9kaXY+XG4gICAqIHdpbGwgYmVjb21lOlxuICAgKiAgIDxkaXY+Zm9vPGJyPmJhcjxwPmFiYzwvcD48L2Rpdj5cbiAgICovXG4gIF9yZXBsYWNlQnJzKGVsZW0pIHtcbiAgICB0aGlzLl9mb3JFYWNoTm9kZSh0aGlzLl9nZXRBbGxOb2Rlc1dpdGhUYWcoZWxlbSwgW1wiYnJcIl0pLCBmdW5jdGlvbiAoYnIpIHtcbiAgICAgIHZhciBuZXh0ID0gYnIubmV4dFNpYmxpbmc7XG5cbiAgICAgIC8vIFdoZXRoZXIgMiBvciBtb3JlIDxicj4gZWxlbWVudHMgaGF2ZSBiZWVuIGZvdW5kIGFuZCByZXBsYWNlZCB3aXRoIGFcbiAgICAgIC8vIDxwPiBibG9jay5cbiAgICAgIHZhciByZXBsYWNlZCA9IGZhbHNlO1xuXG4gICAgICAvLyBJZiB3ZSBmaW5kIGEgPGJyPiBjaGFpbiwgcmVtb3ZlIHRoZSA8YnI+cyB1bnRpbCB3ZSBoaXQgYW5vdGhlciBub2RlXG4gICAgICAvLyBvciBub24td2hpdGVzcGFjZS4gVGhpcyBsZWF2ZXMgYmVoaW5kIHRoZSBmaXJzdCA8YnI+IGluIHRoZSBjaGFpblxuICAgICAgLy8gKHdoaWNoIHdpbGwgYmUgcmVwbGFjZWQgd2l0aCBhIDxwPiBsYXRlcikuXG4gICAgICB3aGlsZSAoKG5leHQgPSB0aGlzLl9uZXh0Tm9kZShuZXh0KSkgJiYgbmV4dC50YWdOYW1lID09IFwiQlJcIikge1xuICAgICAgICByZXBsYWNlZCA9IHRydWU7XG4gICAgICAgIHZhciBiclNpYmxpbmcgPSBuZXh0Lm5leHRTaWJsaW5nO1xuICAgICAgICBuZXh0LnJlbW92ZSgpO1xuICAgICAgICBuZXh0ID0gYnJTaWJsaW5nO1xuICAgICAgfVxuXG4gICAgICAvLyBJZiB3ZSByZW1vdmVkIGEgPGJyPiBjaGFpbiwgcmVwbGFjZSB0aGUgcmVtYWluaW5nIDxicj4gd2l0aCBhIDxwPi4gQWRkXG4gICAgICAvLyBhbGwgc2libGluZyBub2RlcyBhcyBjaGlsZHJlbiBvZiB0aGUgPHA+IHVudGlsIHdlIGhpdCBhbm90aGVyIDxicj5cbiAgICAgIC8vIGNoYWluLlxuICAgICAgaWYgKHJlcGxhY2VkKSB7XG4gICAgICAgIHZhciBwID0gdGhpcy5fZG9jLmNyZWF0ZUVsZW1lbnQoXCJwXCIpO1xuICAgICAgICBici5wYXJlbnROb2RlLnJlcGxhY2VDaGlsZChwLCBicik7XG5cbiAgICAgICAgbmV4dCA9IHAubmV4dFNpYmxpbmc7XG4gICAgICAgIHdoaWxlIChuZXh0KSB7XG4gICAgICAgICAgLy8gSWYgd2UndmUgaGl0IGFub3RoZXIgPGJyPjxicj4sIHdlJ3JlIGRvbmUgYWRkaW5nIGNoaWxkcmVuIHRvIHRoaXMgPHA+LlxuICAgICAgICAgIGlmIChuZXh0LnRhZ05hbWUgPT0gXCJCUlwiKSB7XG4gICAgICAgICAgICB2YXIgbmV4dEVsZW0gPSB0aGlzLl9uZXh0Tm9kZShuZXh0Lm5leHRTaWJsaW5nKTtcbiAgICAgICAgICAgIGlmIChuZXh0RWxlbSAmJiBuZXh0RWxlbS50YWdOYW1lID09IFwiQlJcIikge1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG5cbiAgICAgICAgICBpZiAoIXRoaXMuX2lzUGhyYXNpbmdDb250ZW50KG5leHQpKSB7XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG5cbiAgICAgICAgICAvLyBPdGhlcndpc2UsIG1ha2UgdGhpcyBub2RlIGEgY2hpbGQgb2YgdGhlIG5ldyA8cD4uXG4gICAgICAgICAgdmFyIHNpYmxpbmcgPSBuZXh0Lm5leHRTaWJsaW5nO1xuICAgICAgICAgIHAuYXBwZW5kQ2hpbGQobmV4dCk7XG4gICAgICAgICAgbmV4dCA9IHNpYmxpbmc7XG4gICAgICAgIH1cblxuICAgICAgICB3aGlsZSAocC5sYXN0Q2hpbGQgJiYgdGhpcy5faXNXaGl0ZXNwYWNlKHAubGFzdENoaWxkKSkge1xuICAgICAgICAgIHAubGFzdENoaWxkLnJlbW92ZSgpO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKHAucGFyZW50Tm9kZS50YWdOYW1lID09PSBcIlBcIikge1xuICAgICAgICAgIHRoaXMuX3NldE5vZGVUYWcocC5wYXJlbnROb2RlLCBcIkRJVlwiKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICB9LFxuXG4gIF9zZXROb2RlVGFnKG5vZGUsIHRhZykge1xuICAgIHRoaXMubG9nKFwiX3NldE5vZGVUYWdcIiwgbm9kZSwgdGFnKTtcbiAgICBpZiAodGhpcy5fZG9jSlNET01QYXJzZXIpIHtcbiAgICAgIG5vZGUubG9jYWxOYW1lID0gdGFnLnRvTG93ZXJDYXNlKCk7XG4gICAgICBub2RlLnRhZ05hbWUgPSB0YWcudG9VcHBlckNhc2UoKTtcbiAgICAgIHJldHVybiBub2RlO1xuICAgIH1cblxuICAgIHZhciByZXBsYWNlbWVudCA9IG5vZGUub3duZXJEb2N1bWVudC5jcmVhdGVFbGVtZW50KHRhZyk7XG4gICAgd2hpbGUgKG5vZGUuZmlyc3RDaGlsZCkge1xuICAgICAgcmVwbGFjZW1lbnQuYXBwZW5kQ2hpbGQobm9kZS5maXJzdENoaWxkKTtcbiAgICB9XG4gICAgbm9kZS5wYXJlbnROb2RlLnJlcGxhY2VDaGlsZChyZXBsYWNlbWVudCwgbm9kZSk7XG4gICAgaWYgKG5vZGUucmVhZGFiaWxpdHkpIHtcbiAgICAgIHJlcGxhY2VtZW50LnJlYWRhYmlsaXR5ID0gbm9kZS5yZWFkYWJpbGl0eTtcbiAgICB9XG5cbiAgICBmb3IgKHZhciBpID0gMDsgaSA8IG5vZGUuYXR0cmlidXRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgcmVwbGFjZW1lbnQuc2V0QXR0cmlidXRlTm9kZShub2RlLmF0dHJpYnV0ZXNbaV0uY2xvbmVOb2RlKCkpO1xuICAgIH1cbiAgICByZXR1cm4gcmVwbGFjZW1lbnQ7XG4gIH0sXG5cbiAgLyoqXG4gICAqIFByZXBhcmUgdGhlIGFydGljbGUgbm9kZSBmb3IgZGlzcGxheS4gQ2xlYW4gb3V0IGFueSBpbmxpbmUgc3R5bGVzLFxuICAgKiBpZnJhbWVzLCBmb3Jtcywgc3RyaXAgZXh0cmFuZW91cyA8cD4gdGFncywgZXRjLlxuICAgKlxuICAgKiBAcGFyYW0gRWxlbWVudFxuICAgKiBAcmV0dXJuIHZvaWRcbiAgICoqL1xuICBfcHJlcEFydGljbGUoYXJ0aWNsZUNvbnRlbnQpIHtcbiAgICB0aGlzLl9jbGVhblN0eWxlcyhhcnRpY2xlQ29udGVudCk7XG5cbiAgICAvLyBDaGVjayBmb3IgZGF0YSB0YWJsZXMgYmVmb3JlIHdlIGNvbnRpbnVlLCB0byBhdm9pZCByZW1vdmluZyBpdGVtcyBpblxuICAgIC8vIHRob3NlIHRhYmxlcywgd2hpY2ggd2lsbCBvZnRlbiBiZSBpc29sYXRlZCBldmVuIHRob3VnaCB0aGV5J3JlXG4gICAgLy8gdmlzdWFsbHkgbGlua2VkIHRvIG90aGVyIGNvbnRlbnQtZnVsIGVsZW1lbnRzICh0ZXh0LCBpbWFnZXMsIGV0Yy4pLlxuICAgIHRoaXMuX21hcmtEYXRhVGFibGVzKGFydGljbGVDb250ZW50KTtcblxuICAgIHRoaXMuX2ZpeExhenlJbWFnZXMoYXJ0aWNsZUNvbnRlbnQpO1xuXG4gICAgLy8gQ2xlYW4gb3V0IGp1bmsgZnJvbSB0aGUgYXJ0aWNsZSBjb250ZW50XG4gICAgdGhpcy5fY2xlYW5Db25kaXRpb25hbGx5KGFydGljbGVDb250ZW50LCBcImZvcm1cIik7XG4gICAgdGhpcy5fY2xlYW5Db25kaXRpb25hbGx5KGFydGljbGVDb250ZW50LCBcImZpZWxkc2V0XCIpO1xuICAgIHRoaXMuX2NsZWFuKGFydGljbGVDb250ZW50LCBcIm9iamVjdFwiKTtcbiAgICB0aGlzLl9jbGVhbihhcnRpY2xlQ29udGVudCwgXCJlbWJlZFwiKTtcbiAgICB0aGlzLl9jbGVhbihhcnRpY2xlQ29udGVudCwgXCJmb290ZXJcIik7XG4gICAgdGhpcy5fY2xlYW4oYXJ0aWNsZUNvbnRlbnQsIFwibGlua1wiKTtcbiAgICB0aGlzLl9jbGVhbihhcnRpY2xlQ29udGVudCwgXCJhc2lkZVwiKTtcblxuICAgIC8vIENsZWFuIG91dCBlbGVtZW50cyB3aXRoIGxpdHRsZSBjb250ZW50IHRoYXQgaGF2ZSBcInNoYXJlXCIgaW4gdGhlaXIgaWQvY2xhc3MgY29tYmluYXRpb25zIGZyb20gZmluYWwgdG9wIGNhbmRpZGF0ZXMsXG4gICAgLy8gd2hpY2ggbWVhbnMgd2UgZG9uJ3QgcmVtb3ZlIHRoZSB0b3AgY2FuZGlkYXRlcyBldmVuIHRoZXkgaGF2ZSBcInNoYXJlXCIuXG5cbiAgICB2YXIgc2hhcmVFbGVtZW50VGhyZXNob2xkID0gdGhpcy5ERUZBVUxUX0NIQVJfVEhSRVNIT0xEO1xuXG4gICAgdGhpcy5fZm9yRWFjaE5vZGUoYXJ0aWNsZUNvbnRlbnQuY2hpbGRyZW4sIGZ1bmN0aW9uICh0b3BDYW5kaWRhdGUpIHtcbiAgICAgIHRoaXMuX2NsZWFuTWF0Y2hlZE5vZGVzKHRvcENhbmRpZGF0ZSwgZnVuY3Rpb24gKG5vZGUsIG1hdGNoU3RyaW5nKSB7XG4gICAgICAgIHJldHVybiAoXG4gICAgICAgICAgdGhpcy5SRUdFWFBTLnNoYXJlRWxlbWVudHMudGVzdChtYXRjaFN0cmluZykgJiZcbiAgICAgICAgICBub2RlLnRleHRDb250ZW50Lmxlbmd0aCA8IHNoYXJlRWxlbWVudFRocmVzaG9sZFxuICAgICAgICApO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLl9jbGVhbihhcnRpY2xlQ29udGVudCwgXCJpZnJhbWVcIik7XG4gICAgdGhpcy5fY2xlYW4oYXJ0aWNsZUNvbnRlbnQsIFwiaW5wdXRcIik7XG4gICAgdGhpcy5fY2xlYW4oYXJ0aWNsZUNvbnRlbnQsIFwidGV4dGFyZWFcIik7XG4gICAgdGhpcy5fY2xlYW4oYXJ0aWNsZUNvbnRlbnQsIFwic2VsZWN0XCIpO1xuICAgIHRoaXMuX2NsZWFuKGFydGljbGVDb250ZW50LCBcImJ1dHRvblwiKTtcbiAgICB0aGlzLl9jbGVhbkhlYWRlcnMoYXJ0aWNsZUNvbnRlbnQpO1xuXG4gICAgLy8gRG8gdGhlc2UgbGFzdCBhcyB0aGUgcHJldmlvdXMgc3R1ZmYgbWF5IGhhdmUgcmVtb3ZlZCBqdW5rXG4gICAgLy8gdGhhdCB3aWxsIGFmZmVjdCB0aGVzZVxuICAgIHRoaXMuX2NsZWFuQ29uZGl0aW9uYWxseShhcnRpY2xlQ29udGVudCwgXCJ0YWJsZVwiKTtcbiAgICB0aGlzLl9jbGVhbkNvbmRpdGlvbmFsbHkoYXJ0aWNsZUNvbnRlbnQsIFwidWxcIik7XG4gICAgdGhpcy5fY2xlYW5Db25kaXRpb25hbGx5KGFydGljbGVDb250ZW50LCBcImRpdlwiKTtcblxuICAgIC8vIHJlcGxhY2UgSDEgd2l0aCBIMiBhcyBIMSBzaG91bGQgYmUgb25seSB0aXRsZSB0aGF0IGlzIGRpc3BsYXllZCBzZXBhcmF0ZWx5XG4gICAgdGhpcy5fcmVwbGFjZU5vZGVUYWdzKFxuICAgICAgdGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGFydGljbGVDb250ZW50LCBbXCJoMVwiXSksXG4gICAgICBcImgyXCJcbiAgICApO1xuXG4gICAgLy8gUmVtb3ZlIGV4dHJhIHBhcmFncmFwaHNcbiAgICB0aGlzLl9yZW1vdmVOb2RlcyhcbiAgICAgIHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhhcnRpY2xlQ29udGVudCwgW1wicFwiXSksXG4gICAgICBmdW5jdGlvbiAocGFyYWdyYXBoKSB7XG4gICAgICAgIC8vIEF0IHRoaXMgcG9pbnQsIG5hc3R5IGlmcmFtZXMgaGF2ZSBiZWVuIHJlbW92ZWQ7IG9ubHkgZW1iZWRkZWQgdmlkZW9cbiAgICAgICAgLy8gb25lcyByZW1haW4uXG4gICAgICAgIHZhciBjb250ZW50RWxlbWVudENvdW50ID0gdGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKHBhcmFncmFwaCwgW1xuICAgICAgICAgIFwiaW1nXCIsXG4gICAgICAgICAgXCJlbWJlZFwiLFxuICAgICAgICAgIFwib2JqZWN0XCIsXG4gICAgICAgICAgXCJpZnJhbWVcIixcbiAgICAgICAgXSkubGVuZ3RoO1xuICAgICAgICByZXR1cm4gKFxuICAgICAgICAgIGNvbnRlbnRFbGVtZW50Q291bnQgPT09IDAgJiYgIXRoaXMuX2dldElubmVyVGV4dChwYXJhZ3JhcGgsIGZhbHNlKVxuICAgICAgICApO1xuICAgICAgfVxuICAgICk7XG5cbiAgICB0aGlzLl9mb3JFYWNoTm9kZShcbiAgICAgIHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhhcnRpY2xlQ29udGVudCwgW1wiYnJcIl0pLFxuICAgICAgZnVuY3Rpb24gKGJyKSB7XG4gICAgICAgIHZhciBuZXh0ID0gdGhpcy5fbmV4dE5vZGUoYnIubmV4dFNpYmxpbmcpO1xuICAgICAgICBpZiAobmV4dCAmJiBuZXh0LnRhZ05hbWUgPT0gXCJQXCIpIHtcbiAgICAgICAgICBici5yZW1vdmUoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG5cbiAgICAvLyBSZW1vdmUgc2luZ2xlLWNlbGwgdGFibGVzXG4gICAgdGhpcy5fZm9yRWFjaE5vZGUoXG4gICAgICB0aGlzLl9nZXRBbGxOb2Rlc1dpdGhUYWcoYXJ0aWNsZUNvbnRlbnQsIFtcInRhYmxlXCJdKSxcbiAgICAgIGZ1bmN0aW9uICh0YWJsZSkge1xuICAgICAgICB2YXIgdGJvZHkgPSB0aGlzLl9oYXNTaW5nbGVUYWdJbnNpZGVFbGVtZW50KHRhYmxlLCBcIlRCT0RZXCIpXG4gICAgICAgICAgPyB0YWJsZS5maXJzdEVsZW1lbnRDaGlsZFxuICAgICAgICAgIDogdGFibGU7XG4gICAgICAgIGlmICh0aGlzLl9oYXNTaW5nbGVUYWdJbnNpZGVFbGVtZW50KHRib2R5LCBcIlRSXCIpKSB7XG4gICAgICAgICAgdmFyIHJvdyA9IHRib2R5LmZpcnN0RWxlbWVudENoaWxkO1xuICAgICAgICAgIGlmICh0aGlzLl9oYXNTaW5nbGVUYWdJbnNpZGVFbGVtZW50KHJvdywgXCJURFwiKSkge1xuICAgICAgICAgICAgdmFyIGNlbGwgPSByb3cuZmlyc3RFbGVtZW50Q2hpbGQ7XG4gICAgICAgICAgICBjZWxsID0gdGhpcy5fc2V0Tm9kZVRhZyhcbiAgICAgICAgICAgICAgY2VsbCxcbiAgICAgICAgICAgICAgdGhpcy5fZXZlcnlOb2RlKGNlbGwuY2hpbGROb2RlcywgdGhpcy5faXNQaHJhc2luZ0NvbnRlbnQpXG4gICAgICAgICAgICAgICAgPyBcIlBcIlxuICAgICAgICAgICAgICAgIDogXCJESVZcIlxuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIHRhYmxlLnBhcmVudE5vZGUucmVwbGFjZUNoaWxkKGNlbGwsIHRhYmxlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICApO1xuICB9LFxuXG4gIC8qKlxuICAgKiBJbml0aWFsaXplIGEgbm9kZSB3aXRoIHRoZSByZWFkYWJpbGl0eSBvYmplY3QuIEFsc28gY2hlY2tzIHRoZVxuICAgKiBjbGFzc05hbWUvaWQgZm9yIHNwZWNpYWwgbmFtZXMgdG8gYWRkIHRvIGl0cyBzY29yZS5cbiAgICpcbiAgICogQHBhcmFtIEVsZW1lbnRcbiAgICogQHJldHVybiB2b2lkXG4gICAqKi9cbiAgX2luaXRpYWxpemVOb2RlKG5vZGUpIHtcbiAgICBub2RlLnJlYWRhYmlsaXR5ID0geyBjb250ZW50U2NvcmU6IDAgfTtcblxuICAgIHN3aXRjaCAobm9kZS50YWdOYW1lKSB7XG4gICAgICBjYXNlIFwiRElWXCI6XG4gICAgICAgIG5vZGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlICs9IDU7XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBjYXNlIFwiUFJFXCI6XG4gICAgICBjYXNlIFwiVERcIjpcbiAgICAgIGNhc2UgXCJCTE9DS1FVT1RFXCI6XG4gICAgICAgIG5vZGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlICs9IDM7XG4gICAgICAgIGJyZWFrO1xuXG4gICAgICBjYXNlIFwiQUREUkVTU1wiOlxuICAgICAgY2FzZSBcIk9MXCI6XG4gICAgICBjYXNlIFwiVUxcIjpcbiAgICAgIGNhc2UgXCJETFwiOlxuICAgICAgY2FzZSBcIkREXCI6XG4gICAgICBjYXNlIFwiRFRcIjpcbiAgICAgIGNhc2UgXCJMSVwiOlxuICAgICAgY2FzZSBcIkZPUk1cIjpcbiAgICAgICAgbm9kZS5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmUgLT0gMztcbiAgICAgICAgYnJlYWs7XG5cbiAgICAgIGNhc2UgXCJIMVwiOlxuICAgICAgY2FzZSBcIkgyXCI6XG4gICAgICBjYXNlIFwiSDNcIjpcbiAgICAgIGNhc2UgXCJINFwiOlxuICAgICAgY2FzZSBcIkg1XCI6XG4gICAgICBjYXNlIFwiSDZcIjpcbiAgICAgIGNhc2UgXCJUSFwiOlxuICAgICAgICBub2RlLnJlYWRhYmlsaXR5LmNvbnRlbnRTY29yZSAtPSA1O1xuICAgICAgICBicmVhaztcbiAgICB9XG5cbiAgICBub2RlLnJlYWRhYmlsaXR5LmNvbnRlbnRTY29yZSArPSB0aGlzLl9nZXRDbGFzc1dlaWdodChub2RlKTtcbiAgfSxcblxuICBfcmVtb3ZlQW5kR2V0TmV4dChub2RlKSB7XG4gICAgdmFyIG5leHROb2RlID0gdGhpcy5fZ2V0TmV4dE5vZGUobm9kZSwgdHJ1ZSk7XG4gICAgbm9kZS5yZW1vdmUoKTtcbiAgICByZXR1cm4gbmV4dE5vZGU7XG4gIH0sXG5cbiAgLyoqXG4gICAqIFRyYXZlcnNlIHRoZSBET00gZnJvbSBub2RlIHRvIG5vZGUsIHN0YXJ0aW5nIGF0IHRoZSBub2RlIHBhc3NlZCBpbi5cbiAgICogUGFzcyB0cnVlIGZvciB0aGUgc2Vjb25kIHBhcmFtZXRlciB0byBpbmRpY2F0ZSB0aGlzIG5vZGUgaXRzZWxmXG4gICAqIChhbmQgaXRzIGtpZHMpIGFyZSBnb2luZyBhd2F5LCBhbmQgd2Ugd2FudCB0aGUgbmV4dCBub2RlIG92ZXIuXG4gICAqXG4gICAqIENhbGxpbmcgdGhpcyBpbiBhIGxvb3Agd2lsbCB0cmF2ZXJzZSB0aGUgRE9NIGRlcHRoLWZpcnN0LlxuICAgKlxuICAgKiBAcGFyYW0ge0VsZW1lbnR9IG5vZGVcbiAgICogQHBhcmFtIHtib29sZWFufSBpZ25vcmVTZWxmQW5kS2lkc1xuICAgKiBAcmV0dXJuIHtFbGVtZW50fVxuICAgKi9cbiAgX2dldE5leHROb2RlKG5vZGUsIGlnbm9yZVNlbGZBbmRLaWRzKSB7XG4gICAgLy8gRmlyc3QgY2hlY2sgZm9yIGtpZHMgaWYgdGhvc2UgYXJlbid0IGJlaW5nIGlnbm9yZWRcbiAgICBpZiAoIWlnbm9yZVNlbGZBbmRLaWRzICYmIG5vZGUuZmlyc3RFbGVtZW50Q2hpbGQpIHtcbiAgICAgIHJldHVybiBub2RlLmZpcnN0RWxlbWVudENoaWxkO1xuICAgIH1cbiAgICAvLyBUaGVuIGZvciBzaWJsaW5ncy4uLlxuICAgIGlmIChub2RlLm5leHRFbGVtZW50U2libGluZykge1xuICAgICAgcmV0dXJuIG5vZGUubmV4dEVsZW1lbnRTaWJsaW5nO1xuICAgIH1cbiAgICAvLyBBbmQgZmluYWxseSwgbW92ZSB1cCB0aGUgcGFyZW50IGNoYWluICphbmQqIGZpbmQgYSBzaWJsaW5nXG4gICAgLy8gKGJlY2F1c2UgdGhpcyBpcyBkZXB0aC1maXJzdCB0cmF2ZXJzYWwsIHdlIHdpbGwgaGF2ZSBhbHJlYWR5XG4gICAgLy8gc2VlbiB0aGUgcGFyZW50IG5vZGVzIHRoZW1zZWx2ZXMpLlxuICAgIGRvIHtcbiAgICAgIG5vZGUgPSBub2RlLnBhcmVudE5vZGU7XG4gICAgfSB3aGlsZSAobm9kZSAmJiAhbm9kZS5uZXh0RWxlbWVudFNpYmxpbmcpO1xuICAgIHJldHVybiBub2RlICYmIG5vZGUubmV4dEVsZW1lbnRTaWJsaW5nO1xuICB9LFxuXG4gIC8vIGNvbXBhcmVzIHNlY29uZCB0ZXh0IHRvIGZpcnN0IG9uZVxuICAvLyAxID0gc2FtZSB0ZXh0LCAwID0gY29tcGxldGVseSBkaWZmZXJlbnQgdGV4dFxuICAvLyB3b3JrcyB0aGUgd2F5IHRoYXQgaXQgc3BsaXRzIGJvdGggdGV4dHMgaW50byB3b3JkcyBhbmQgdGhlbiBmaW5kcyB3b3JkcyB0aGF0IGFyZSB1bmlxdWUgaW4gc2Vjb25kIHRleHRcbiAgLy8gdGhlIHJlc3VsdCBpcyBnaXZlbiBieSB0aGUgbG93ZXIgbGVuZ3RoIG9mIHVuaXF1ZSBwYXJ0c1xuICBfdGV4dFNpbWlsYXJpdHkodGV4dEEsIHRleHRCKSB7XG4gICAgdmFyIHRva2Vuc0EgPSB0ZXh0QVxuICAgICAgLnRvTG93ZXJDYXNlKClcbiAgICAgIC5zcGxpdCh0aGlzLlJFR0VYUFMudG9rZW5pemUpXG4gICAgICAuZmlsdGVyKEJvb2xlYW4pO1xuICAgIHZhciB0b2tlbnNCID0gdGV4dEJcbiAgICAgIC50b0xvd2VyQ2FzZSgpXG4gICAgICAuc3BsaXQodGhpcy5SRUdFWFBTLnRva2VuaXplKVxuICAgICAgLmZpbHRlcihCb29sZWFuKTtcbiAgICBpZiAoIXRva2Vuc0EubGVuZ3RoIHx8ICF0b2tlbnNCLmxlbmd0aCkge1xuICAgICAgcmV0dXJuIDA7XG4gICAgfVxuICAgIHZhciB1bmlxVG9rZW5zQiA9IHRva2Vuc0IuZmlsdGVyKHRva2VuID0+ICF0b2tlbnNBLmluY2x1ZGVzKHRva2VuKSk7XG4gICAgdmFyIGRpc3RhbmNlQiA9IHVuaXFUb2tlbnNCLmpvaW4oXCIgXCIpLmxlbmd0aCAvIHRva2Vuc0Iuam9pbihcIiBcIikubGVuZ3RoO1xuICAgIHJldHVybiAxIC0gZGlzdGFuY2VCO1xuICB9LFxuXG4gIC8qKlxuICAgKiBDaGVja3Mgd2hldGhlciBhbiBlbGVtZW50IG5vZGUgY29udGFpbnMgYSB2YWxpZCBieWxpbmVcbiAgICpcbiAgICogQHBhcmFtIG5vZGUge0VsZW1lbnR9XG4gICAqIEBwYXJhbSBtYXRjaFN0cmluZyB7c3RyaW5nfVxuICAgKiBAcmV0dXJuIGJvb2xlYW5cbiAgICovXG4gIF9pc1ZhbGlkQnlsaW5lKG5vZGUsIG1hdGNoU3RyaW5nKSB7XG4gICAgdmFyIHJlbCA9IG5vZGUuZ2V0QXR0cmlidXRlKFwicmVsXCIpO1xuICAgIHZhciBpdGVtcHJvcCA9IG5vZGUuZ2V0QXR0cmlidXRlKFwiaXRlbXByb3BcIik7XG4gICAgdmFyIGJ5bGluZUxlbmd0aCA9IG5vZGUudGV4dENvbnRlbnQudHJpbSgpLmxlbmd0aDtcblxuICAgIHJldHVybiAoXG4gICAgICAocmVsID09PSBcImF1dGhvclwiIHx8XG4gICAgICAgIChpdGVtcHJvcCAmJiBpdGVtcHJvcC5pbmNsdWRlcyhcImF1dGhvclwiKSkgfHxcbiAgICAgICAgdGhpcy5SRUdFWFBTLmJ5bGluZS50ZXN0KG1hdGNoU3RyaW5nKSkgJiZcbiAgICAgICEhYnlsaW5lTGVuZ3RoICYmXG4gICAgICBieWxpbmVMZW5ndGggPCAxMDBcbiAgICApO1xuICB9LFxuXG4gIF9nZXROb2RlQW5jZXN0b3JzKG5vZGUsIG1heERlcHRoKSB7XG4gICAgbWF4RGVwdGggPSBtYXhEZXB0aCB8fCAwO1xuICAgIHZhciBpID0gMCxcbiAgICAgIGFuY2VzdG9ycyA9IFtdO1xuICAgIHdoaWxlIChub2RlLnBhcmVudE5vZGUpIHtcbiAgICAgIGFuY2VzdG9ycy5wdXNoKG5vZGUucGFyZW50Tm9kZSk7XG4gICAgICBpZiAobWF4RGVwdGggJiYgKytpID09PSBtYXhEZXB0aCkge1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICAgIG5vZGUgPSBub2RlLnBhcmVudE5vZGU7XG4gICAgfVxuICAgIHJldHVybiBhbmNlc3RvcnM7XG4gIH0sXG5cbiAgLyoqKlxuICAgKiBncmFiQXJ0aWNsZSAtIFVzaW5nIGEgdmFyaWV0eSBvZiBtZXRyaWNzIChjb250ZW50IHNjb3JlLCBjbGFzc25hbWUsIGVsZW1lbnQgdHlwZXMpLCBmaW5kIHRoZSBjb250ZW50IHRoYXQgaXNcbiAgICogICAgICAgICBtb3N0IGxpa2VseSB0byBiZSB0aGUgc3R1ZmYgYSB1c2VyIHdhbnRzIHRvIHJlYWQuIFRoZW4gcmV0dXJuIGl0IHdyYXBwZWQgdXAgaW4gYSBkaXYuXG4gICAqXG4gICAqIEBwYXJhbSBwYWdlIGEgZG9jdW1lbnQgdG8gcnVuIHVwb24uIE5lZWRzIHRvIGJlIGEgZnVsbCBkb2N1bWVudCwgY29tcGxldGUgd2l0aCBib2R5LlxuICAgKiBAcmV0dXJuIEVsZW1lbnRcbiAgICoqL1xuICAvKiBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgY29tcGxleGl0eSAqL1xuICBfZ3JhYkFydGljbGUocGFnZSkge1xuICAgIHRoaXMubG9nKFwiKioqKiBncmFiQXJ0aWNsZSAqKioqXCIpO1xuICAgIHZhciBkb2MgPSB0aGlzLl9kb2M7XG4gICAgdmFyIGlzUGFnaW5nID0gcGFnZSAhPT0gbnVsbDtcbiAgICBwYWdlID0gcGFnZSA/IHBhZ2UgOiB0aGlzLl9kb2MuYm9keTtcblxuICAgIC8vIFdlIGNhbid0IGdyYWIgYW4gYXJ0aWNsZSBpZiB3ZSBkb24ndCBoYXZlIGEgcGFnZSFcbiAgICBpZiAoIXBhZ2UpIHtcbiAgICAgIHRoaXMubG9nKFwiTm8gYm9keSBmb3VuZCBpbiBkb2N1bWVudC4gQWJvcnQuXCIpO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgdmFyIHBhZ2VDYWNoZUh0bWwgPSBwYWdlLmlubmVySFRNTDtcblxuICAgIHdoaWxlICh0cnVlKSB7XG4gICAgICB0aGlzLmxvZyhcIlN0YXJ0aW5nIGdyYWJBcnRpY2xlIGxvb3BcIik7XG4gICAgICB2YXIgc3RyaXBVbmxpa2VseUNhbmRpZGF0ZXMgPSB0aGlzLl9mbGFnSXNBY3RpdmUoXG4gICAgICAgIHRoaXMuRkxBR19TVFJJUF9VTkxJS0VMWVNcbiAgICAgICk7XG5cbiAgICAgIC8vIEZpcnN0LCBub2RlIHByZXBwaW5nLiBUcmFzaCBub2RlcyB0aGF0IGxvb2sgY3J1ZGR5IChsaWtlIG9uZXMgd2l0aCB0aGVcbiAgICAgIC8vIGNsYXNzIG5hbWUgXCJjb21tZW50XCIsIGV0YyksIGFuZCB0dXJuIGRpdnMgaW50byBQIHRhZ3Mgd2hlcmUgdGhleSBoYXZlIGJlZW5cbiAgICAgIC8vIHVzZWQgaW5hcHByb3ByaWF0ZWx5IChhcyBpbiwgd2hlcmUgdGhleSBjb250YWluIG5vIG90aGVyIGJsb2NrIGxldmVsIGVsZW1lbnRzLilcbiAgICAgIHZhciBlbGVtZW50c1RvU2NvcmUgPSBbXTtcbiAgICAgIHZhciBub2RlID0gdGhpcy5fZG9jLmRvY3VtZW50RWxlbWVudDtcblxuICAgICAgbGV0IHNob3VsZFJlbW92ZVRpdGxlSGVhZGVyID0gdHJ1ZTtcblxuICAgICAgd2hpbGUgKG5vZGUpIHtcbiAgICAgICAgaWYgKG5vZGUudGFnTmFtZSA9PT0gXCJIVE1MXCIpIHtcbiAgICAgICAgICB0aGlzLl9hcnRpY2xlTGFuZyA9IG5vZGUuZ2V0QXR0cmlidXRlKFwibGFuZ1wiKTtcbiAgICAgICAgfVxuXG4gICAgICAgIHZhciBtYXRjaFN0cmluZyA9IG5vZGUuY2xhc3NOYW1lICsgXCIgXCIgKyBub2RlLmlkO1xuXG4gICAgICAgIGlmICghdGhpcy5faXNQcm9iYWJseVZpc2libGUobm9kZSkpIHtcbiAgICAgICAgICB0aGlzLmxvZyhcIlJlbW92aW5nIGhpZGRlbiBub2RlIC0gXCIgKyBtYXRjaFN0cmluZyk7XG4gICAgICAgICAgbm9kZSA9IHRoaXMuX3JlbW92ZUFuZEdldE5leHQobm9kZSk7XG4gICAgICAgICAgY29udGludWU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVc2VyIGlzIG5vdCBhYmxlIHRvIHNlZSBlbGVtZW50cyBhcHBsaWVkIHdpdGggYm90aCBcImFyaWEtbW9kYWwgPSB0cnVlXCIgYW5kIFwicm9sZSA9IGRpYWxvZ1wiXG4gICAgICAgIGlmIChcbiAgICAgICAgICBub2RlLmdldEF0dHJpYnV0ZShcImFyaWEtbW9kYWxcIikgPT0gXCJ0cnVlXCIgJiZcbiAgICAgICAgICBub2RlLmdldEF0dHJpYnV0ZShcInJvbGVcIikgPT0gXCJkaWFsb2dcIlxuICAgICAgICApIHtcbiAgICAgICAgICBub2RlID0gdGhpcy5fcmVtb3ZlQW5kR2V0TmV4dChub2RlKTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIElmIHdlIGRvbid0IGhhdmUgYSBieWxpbmUgeWV0IGNoZWNrIHRvIHNlZSBpZiB0aGlzIG5vZGUgaXMgYSBieWxpbmU7IGlmIGl0IGlzIHN0b3JlIHRoZSBieWxpbmUgYW5kIHJlbW92ZSB0aGUgbm9kZS5cbiAgICAgICAgaWYgKFxuICAgICAgICAgICF0aGlzLl9hcnRpY2xlQnlsaW5lICYmXG4gICAgICAgICAgIXRoaXMuX21ldGFkYXRhLmJ5bGluZSAmJlxuICAgICAgICAgIHRoaXMuX2lzVmFsaWRCeWxpbmUobm9kZSwgbWF0Y2hTdHJpbmcpXG4gICAgICAgICkge1xuICAgICAgICAgIC8vIEZpbmQgY2hpbGQgbm9kZSBtYXRjaGluZyBbaXRlbXByb3A9XCJuYW1lXCJdIGFuZCB1c2UgdGhhdCBpZiBpdCBleGlzdHMgZm9yIGEgbW9yZSBhY2N1cmF0ZSBhdXRob3IgbmFtZSBieWxpbmVcbiAgICAgICAgICB2YXIgZW5kT2ZTZWFyY2hNYXJrZXJOb2RlID0gdGhpcy5fZ2V0TmV4dE5vZGUobm9kZSwgdHJ1ZSk7XG4gICAgICAgICAgdmFyIG5leHQgPSB0aGlzLl9nZXROZXh0Tm9kZShub2RlKTtcbiAgICAgICAgICB2YXIgaXRlbVByb3BOYW1lTm9kZSA9IG51bGw7XG4gICAgICAgICAgd2hpbGUgKG5leHQgJiYgbmV4dCAhPSBlbmRPZlNlYXJjaE1hcmtlck5vZGUpIHtcbiAgICAgICAgICAgIHZhciBpdGVtcHJvcCA9IG5leHQuZ2V0QXR0cmlidXRlKFwiaXRlbXByb3BcIik7XG4gICAgICAgICAgICBpZiAoaXRlbXByb3AgJiYgaXRlbXByb3AuaW5jbHVkZXMoXCJuYW1lXCIpKSB7XG4gICAgICAgICAgICAgIGl0ZW1Qcm9wTmFtZU5vZGUgPSBuZXh0O1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgIG5leHQgPSB0aGlzLl9nZXROZXh0Tm9kZShuZXh0KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgdGhpcy5fYXJ0aWNsZUJ5bGluZSA9IChpdGVtUHJvcE5hbWVOb2RlID8/IG5vZGUpLnRleHRDb250ZW50LnRyaW0oKTtcbiAgICAgICAgICBub2RlID0gdGhpcy5fcmVtb3ZlQW5kR2V0TmV4dChub2RlKTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChzaG91bGRSZW1vdmVUaXRsZUhlYWRlciAmJiB0aGlzLl9oZWFkZXJEdXBsaWNhdGVzVGl0bGUobm9kZSkpIHtcbiAgICAgICAgICB0aGlzLmxvZyhcbiAgICAgICAgICAgIFwiUmVtb3ZpbmcgaGVhZGVyOiBcIixcbiAgICAgICAgICAgIG5vZGUudGV4dENvbnRlbnQudHJpbSgpLFxuICAgICAgICAgICAgdGhpcy5fYXJ0aWNsZVRpdGxlLnRyaW0oKVxuICAgICAgICAgICk7XG4gICAgICAgICAgc2hvdWxkUmVtb3ZlVGl0bGVIZWFkZXIgPSBmYWxzZTtcbiAgICAgICAgICBub2RlID0gdGhpcy5fcmVtb3ZlQW5kR2V0TmV4dChub2RlKTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFJlbW92ZSB1bmxpa2VseSBjYW5kaWRhdGVzXG4gICAgICAgIGlmIChzdHJpcFVubGlrZWx5Q2FuZGlkYXRlcykge1xuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgIHRoaXMuUkVHRVhQUy51bmxpa2VseUNhbmRpZGF0ZXMudGVzdChtYXRjaFN0cmluZykgJiZcbiAgICAgICAgICAgICF0aGlzLlJFR0VYUFMub2tNYXliZUl0c0FDYW5kaWRhdGUudGVzdChtYXRjaFN0cmluZykgJiZcbiAgICAgICAgICAgICF0aGlzLl9oYXNBbmNlc3RvclRhZyhub2RlLCBcInRhYmxlXCIpICYmXG4gICAgICAgICAgICAhdGhpcy5faGFzQW5jZXN0b3JUYWcobm9kZSwgXCJjb2RlXCIpICYmXG4gICAgICAgICAgICBub2RlLnRhZ05hbWUgIT09IFwiQk9EWVwiICYmXG4gICAgICAgICAgICBub2RlLnRhZ05hbWUgIT09IFwiQVwiXG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICB0aGlzLmxvZyhcIlJlbW92aW5nIHVubGlrZWx5IGNhbmRpZGF0ZSAtIFwiICsgbWF0Y2hTdHJpbmcpO1xuICAgICAgICAgICAgbm9kZSA9IHRoaXMuX3JlbW92ZUFuZEdldE5leHQobm9kZSk7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBpZiAodGhpcy5VTkxJS0VMWV9ST0xFUy5pbmNsdWRlcyhub2RlLmdldEF0dHJpYnV0ZShcInJvbGVcIikpKSB7XG4gICAgICAgICAgICB0aGlzLmxvZyhcbiAgICAgICAgICAgICAgXCJSZW1vdmluZyBjb250ZW50IHdpdGggcm9sZSBcIiArXG4gICAgICAgICAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoXCJyb2xlXCIpICtcbiAgICAgICAgICAgICAgICBcIiAtIFwiICtcbiAgICAgICAgICAgICAgICBtYXRjaFN0cmluZ1xuICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIG5vZGUgPSB0aGlzLl9yZW1vdmVBbmRHZXROZXh0KG5vZGUpO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gUmVtb3ZlIERJViwgU0VDVElPTiwgYW5kIEhFQURFUiBub2RlcyB3aXRob3V0IGFueSBjb250ZW50KGUuZy4gdGV4dCwgaW1hZ2UsIHZpZGVvLCBvciBpZnJhbWUpLlxuICAgICAgICBpZiAoXG4gICAgICAgICAgKG5vZGUudGFnTmFtZSA9PT0gXCJESVZcIiB8fFxuICAgICAgICAgICAgbm9kZS50YWdOYW1lID09PSBcIlNFQ1RJT05cIiB8fFxuICAgICAgICAgICAgbm9kZS50YWdOYW1lID09PSBcIkhFQURFUlwiIHx8XG4gICAgICAgICAgICBub2RlLnRhZ05hbWUgPT09IFwiSDFcIiB8fFxuICAgICAgICAgICAgbm9kZS50YWdOYW1lID09PSBcIkgyXCIgfHxcbiAgICAgICAgICAgIG5vZGUudGFnTmFtZSA9PT0gXCJIM1wiIHx8XG4gICAgICAgICAgICBub2RlLnRhZ05hbWUgPT09IFwiSDRcIiB8fFxuICAgICAgICAgICAgbm9kZS50YWdOYW1lID09PSBcIkg1XCIgfHxcbiAgICAgICAgICAgIG5vZGUudGFnTmFtZSA9PT0gXCJINlwiKSAmJlxuICAgICAgICAgIHRoaXMuX2lzRWxlbWVudFdpdGhvdXRDb250ZW50KG5vZGUpXG4gICAgICAgICkge1xuICAgICAgICAgIG5vZGUgPSB0aGlzLl9yZW1vdmVBbmRHZXROZXh0KG5vZGUpO1xuICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKHRoaXMuREVGQVVMVF9UQUdTX1RPX1NDT1JFLmluY2x1ZGVzKG5vZGUudGFnTmFtZSkpIHtcbiAgICAgICAgICBlbGVtZW50c1RvU2NvcmUucHVzaChub2RlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIFR1cm4gYWxsIGRpdnMgdGhhdCBkb24ndCBoYXZlIGNoaWxkcmVuIGJsb2NrIGxldmVsIGVsZW1lbnRzIGludG8gcCdzXG4gICAgICAgIGlmIChub2RlLnRhZ05hbWUgPT09IFwiRElWXCIpIHtcbiAgICAgICAgICAvLyBQdXQgcGhyYXNpbmcgY29udGVudCBpbnRvIHBhcmFncmFwaHMuXG4gICAgICAgICAgdmFyIHAgPSBudWxsO1xuICAgICAgICAgIHZhciBjaGlsZE5vZGUgPSBub2RlLmZpcnN0Q2hpbGQ7XG4gICAgICAgICAgd2hpbGUgKGNoaWxkTm9kZSkge1xuICAgICAgICAgICAgdmFyIG5leHRTaWJsaW5nID0gY2hpbGROb2RlLm5leHRTaWJsaW5nO1xuICAgICAgICAgICAgaWYgKHRoaXMuX2lzUGhyYXNpbmdDb250ZW50KGNoaWxkTm9kZSkpIHtcbiAgICAgICAgICAgICAgaWYgKHAgIT09IG51bGwpIHtcbiAgICAgICAgICAgICAgICBwLmFwcGVuZENoaWxkKGNoaWxkTm9kZSk7XG4gICAgICAgICAgICAgIH0gZWxzZSBpZiAoIXRoaXMuX2lzV2hpdGVzcGFjZShjaGlsZE5vZGUpKSB7XG4gICAgICAgICAgICAgICAgcCA9IGRvYy5jcmVhdGVFbGVtZW50KFwicFwiKTtcbiAgICAgICAgICAgICAgICBub2RlLnJlcGxhY2VDaGlsZChwLCBjaGlsZE5vZGUpO1xuICAgICAgICAgICAgICAgIHAuYXBwZW5kQ2hpbGQoY2hpbGROb2RlKTtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfSBlbHNlIGlmIChwICE9PSBudWxsKSB7XG4gICAgICAgICAgICAgIHdoaWxlIChwLmxhc3RDaGlsZCAmJiB0aGlzLl9pc1doaXRlc3BhY2UocC5sYXN0Q2hpbGQpKSB7XG4gICAgICAgICAgICAgICAgcC5sYXN0Q2hpbGQucmVtb3ZlKCk7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgcCA9IG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBjaGlsZE5vZGUgPSBuZXh0U2libGluZztcbiAgICAgICAgICB9XG5cbiAgICAgICAgICAvLyBTaXRlcyBsaWtlIGh0dHA6Ly9tb2JpbGUuc2xhdGUuY29tIGVuY2xvc2VzIGVhY2ggcGFyYWdyYXBoIHdpdGggYSBESVZcbiAgICAgICAgICAvLyBlbGVtZW50LiBESVZzIHdpdGggb25seSBhIFAgZWxlbWVudCBpbnNpZGUgYW5kIG5vIHRleHQgY29udGVudCBjYW4gYmVcbiAgICAgICAgICAvLyBzYWZlbHkgY29udmVydGVkIGludG8gcGxhaW4gUCBlbGVtZW50cyB0byBhdm9pZCBjb25mdXNpbmcgdGhlIHNjb3JpbmdcbiAgICAgICAgICAvLyBhbGdvcml0aG0gd2l0aCBESVZzIHdpdGggYXJlLCBpbiBwcmFjdGljZSwgcGFyYWdyYXBocy5cbiAgICAgICAgICBpZiAoXG4gICAgICAgICAgICB0aGlzLl9oYXNTaW5nbGVUYWdJbnNpZGVFbGVtZW50KG5vZGUsIFwiUFwiKSAmJlxuICAgICAgICAgICAgdGhpcy5fZ2V0TGlua0RlbnNpdHkobm9kZSkgPCAwLjI1XG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICB2YXIgbmV3Tm9kZSA9IG5vZGUuY2hpbGRyZW5bMF07XG4gICAgICAgICAgICBub2RlLnBhcmVudE5vZGUucmVwbGFjZUNoaWxkKG5ld05vZGUsIG5vZGUpO1xuICAgICAgICAgICAgbm9kZSA9IG5ld05vZGU7XG4gICAgICAgICAgICBlbGVtZW50c1RvU2NvcmUucHVzaChub2RlKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKCF0aGlzLl9oYXNDaGlsZEJsb2NrRWxlbWVudChub2RlKSkge1xuICAgICAgICAgICAgbm9kZSA9IHRoaXMuX3NldE5vZGVUYWcobm9kZSwgXCJQXCIpO1xuICAgICAgICAgICAgZWxlbWVudHNUb1Njb3JlLnB1c2gobm9kZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIG5vZGUgPSB0aGlzLl9nZXROZXh0Tm9kZShub2RlKTtcbiAgICAgIH1cblxuICAgICAgLyoqXG4gICAgICAgKiBMb29wIHRocm91Z2ggYWxsIHBhcmFncmFwaHMsIGFuZCBhc3NpZ24gYSBzY29yZSB0byB0aGVtIGJhc2VkIG9uIGhvdyBjb250ZW50LXkgdGhleSBsb29rLlxuICAgICAgICogVGhlbiBhZGQgdGhlaXIgc2NvcmUgdG8gdGhlaXIgcGFyZW50IG5vZGUuXG4gICAgICAgKlxuICAgICAgICogQSBzY29yZSBpcyBkZXRlcm1pbmVkIGJ5IHRoaW5ncyBsaWtlIG51bWJlciBvZiBjb21tYXMsIGNsYXNzIG5hbWVzLCBldGMuIE1heWJlIGV2ZW50dWFsbHkgbGluayBkZW5zaXR5LlxuICAgICAgICoqL1xuICAgICAgdmFyIGNhbmRpZGF0ZXMgPSBbXTtcbiAgICAgIHRoaXMuX2ZvckVhY2hOb2RlKGVsZW1lbnRzVG9TY29yZSwgZnVuY3Rpb24gKGVsZW1lbnRUb1Njb3JlKSB7XG4gICAgICAgIGlmIChcbiAgICAgICAgICAhZWxlbWVudFRvU2NvcmUucGFyZW50Tm9kZSB8fFxuICAgICAgICAgIHR5cGVvZiBlbGVtZW50VG9TY29yZS5wYXJlbnROb2RlLnRhZ05hbWUgPT09IFwidW5kZWZpbmVkXCJcbiAgICAgICAgKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gSWYgdGhpcyBwYXJhZ3JhcGggaXMgbGVzcyB0aGFuIDI1IGNoYXJhY3RlcnMsIGRvbid0IGV2ZW4gY291bnQgaXQuXG4gICAgICAgIHZhciBpbm5lclRleHQgPSB0aGlzLl9nZXRJbm5lclRleHQoZWxlbWVudFRvU2NvcmUpO1xuICAgICAgICBpZiAoaW5uZXJUZXh0Lmxlbmd0aCA8IDI1KSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gRXhjbHVkZSBub2RlcyB3aXRoIG5vIGFuY2VzdG9yLlxuICAgICAgICB2YXIgYW5jZXN0b3JzID0gdGhpcy5fZ2V0Tm9kZUFuY2VzdG9ycyhlbGVtZW50VG9TY29yZSwgNSk7XG4gICAgICAgIGlmIChhbmNlc3RvcnMubGVuZ3RoID09PSAwKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG5cbiAgICAgICAgdmFyIGNvbnRlbnRTY29yZSA9IDA7XG5cbiAgICAgICAgLy8gQWRkIGEgcG9pbnQgZm9yIHRoZSBwYXJhZ3JhcGggaXRzZWxmIGFzIGEgYmFzZS5cbiAgICAgICAgY29udGVudFNjb3JlICs9IDE7XG5cbiAgICAgICAgLy8gQWRkIHBvaW50cyBmb3IgYW55IGNvbW1hcyB3aXRoaW4gdGhpcyBwYXJhZ3JhcGguXG4gICAgICAgIGNvbnRlbnRTY29yZSArPSBpbm5lclRleHQuc3BsaXQodGhpcy5SRUdFWFBTLmNvbW1hcykubGVuZ3RoO1xuXG4gICAgICAgIC8vIEZvciBldmVyeSAxMDAgY2hhcmFjdGVycyBpbiB0aGlzIHBhcmFncmFwaCwgYWRkIGFub3RoZXIgcG9pbnQuIFVwIHRvIDMgcG9pbnRzLlxuICAgICAgICBjb250ZW50U2NvcmUgKz0gTWF0aC5taW4oTWF0aC5mbG9vcihpbm5lclRleHQubGVuZ3RoIC8gMTAwKSwgMyk7XG5cbiAgICAgICAgLy8gSW5pdGlhbGl6ZSBhbmQgc2NvcmUgYW5jZXN0b3JzLlxuICAgICAgICB0aGlzLl9mb3JFYWNoTm9kZShhbmNlc3RvcnMsIGZ1bmN0aW9uIChhbmNlc3RvciwgbGV2ZWwpIHtcbiAgICAgICAgICBpZiAoXG4gICAgICAgICAgICAhYW5jZXN0b3IudGFnTmFtZSB8fFxuICAgICAgICAgICAgIWFuY2VzdG9yLnBhcmVudE5vZGUgfHxcbiAgICAgICAgICAgIHR5cGVvZiBhbmNlc3Rvci5wYXJlbnROb2RlLnRhZ05hbWUgPT09IFwidW5kZWZpbmVkXCJcbiAgICAgICAgICApIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBpZiAodHlwZW9mIGFuY2VzdG9yLnJlYWRhYmlsaXR5ID09PSBcInVuZGVmaW5lZFwiKSB7XG4gICAgICAgICAgICB0aGlzLl9pbml0aWFsaXplTm9kZShhbmNlc3Rvcik7XG4gICAgICAgICAgICBjYW5kaWRhdGVzLnB1c2goYW5jZXN0b3IpO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIC8vIE5vZGUgc2NvcmUgZGl2aWRlcjpcbiAgICAgICAgICAvLyAtIHBhcmVudDogICAgICAgICAgICAgMSAobm8gZGl2aXNpb24pXG4gICAgICAgICAgLy8gLSBncmFuZHBhcmVudDogICAgICAgIDJcbiAgICAgICAgICAvLyAtIGdyZWF0IGdyYW5kcGFyZW50KzogYW5jZXN0b3IgbGV2ZWwgKiAzXG4gICAgICAgICAgaWYgKGxldmVsID09PSAwKSB7XG4gICAgICAgICAgICB2YXIgc2NvcmVEaXZpZGVyID0gMTtcbiAgICAgICAgICB9IGVsc2UgaWYgKGxldmVsID09PSAxKSB7XG4gICAgICAgICAgICBzY29yZURpdmlkZXIgPSAyO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBzY29yZURpdmlkZXIgPSBsZXZlbCAqIDM7XG4gICAgICAgICAgfVxuICAgICAgICAgIGFuY2VzdG9yLnJlYWRhYmlsaXR5LmNvbnRlbnRTY29yZSArPSBjb250ZW50U2NvcmUgLyBzY29yZURpdmlkZXI7XG4gICAgICAgIH0pO1xuICAgICAgfSk7XG5cbiAgICAgIC8vIEFmdGVyIHdlJ3ZlIGNhbGN1bGF0ZWQgc2NvcmVzLCBsb29wIHRocm91Z2ggYWxsIG9mIHRoZSBwb3NzaWJsZVxuICAgICAgLy8gY2FuZGlkYXRlIG5vZGVzIHdlIGZvdW5kIGFuZCBmaW5kIHRoZSBvbmUgd2l0aCB0aGUgaGlnaGVzdCBzY29yZS5cbiAgICAgIHZhciB0b3BDYW5kaWRhdGVzID0gW107XG4gICAgICBmb3IgKHZhciBjID0gMCwgY2wgPSBjYW5kaWRhdGVzLmxlbmd0aDsgYyA8IGNsOyBjICs9IDEpIHtcbiAgICAgICAgdmFyIGNhbmRpZGF0ZSA9IGNhbmRpZGF0ZXNbY107XG5cbiAgICAgICAgLy8gU2NhbGUgdGhlIGZpbmFsIGNhbmRpZGF0ZXMgc2NvcmUgYmFzZWQgb24gbGluayBkZW5zaXR5LiBHb29kIGNvbnRlbnRcbiAgICAgICAgLy8gc2hvdWxkIGhhdmUgYSByZWxhdGl2ZWx5IHNtYWxsIGxpbmsgZGVuc2l0eSAoNSUgb3IgbGVzcykgYW5kIGJlIG1vc3RseVxuICAgICAgICAvLyB1bmFmZmVjdGVkIGJ5IHRoaXMgb3BlcmF0aW9uLlxuICAgICAgICB2YXIgY2FuZGlkYXRlU2NvcmUgPVxuICAgICAgICAgIGNhbmRpZGF0ZS5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmUgKlxuICAgICAgICAgICgxIC0gdGhpcy5fZ2V0TGlua0RlbnNpdHkoY2FuZGlkYXRlKSk7XG4gICAgICAgIGNhbmRpZGF0ZS5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmUgPSBjYW5kaWRhdGVTY29yZTtcblxuICAgICAgICB0aGlzLmxvZyhcIkNhbmRpZGF0ZTpcIiwgY2FuZGlkYXRlLCBcIndpdGggc2NvcmUgXCIgKyBjYW5kaWRhdGVTY29yZSk7XG5cbiAgICAgICAgZm9yICh2YXIgdCA9IDA7IHQgPCB0aGlzLl9uYlRvcENhbmRpZGF0ZXM7IHQrKykge1xuICAgICAgICAgIHZhciBhVG9wQ2FuZGlkYXRlID0gdG9wQ2FuZGlkYXRlc1t0XTtcblxuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICFhVG9wQ2FuZGlkYXRlIHx8XG4gICAgICAgICAgICBjYW5kaWRhdGVTY29yZSA+IGFUb3BDYW5kaWRhdGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlXG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICB0b3BDYW5kaWRhdGVzLnNwbGljZSh0LCAwLCBjYW5kaWRhdGUpO1xuICAgICAgICAgICAgaWYgKHRvcENhbmRpZGF0ZXMubGVuZ3RoID4gdGhpcy5fbmJUb3BDYW5kaWRhdGVzKSB7XG4gICAgICAgICAgICAgIHRvcENhbmRpZGF0ZXMucG9wKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBicmVhaztcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgdmFyIHRvcENhbmRpZGF0ZSA9IHRvcENhbmRpZGF0ZXNbMF0gfHwgbnVsbDtcbiAgICAgIHZhciBuZWVkZWRUb0NyZWF0ZVRvcENhbmRpZGF0ZSA9IGZhbHNlO1xuICAgICAgdmFyIHBhcmVudE9mVG9wQ2FuZGlkYXRlO1xuXG4gICAgICAvLyBJZiB3ZSBzdGlsbCBoYXZlIG5vIHRvcCBjYW5kaWRhdGUsIGp1c3QgdXNlIHRoZSBib2R5IGFzIGEgbGFzdCByZXNvcnQuXG4gICAgICAvLyBXZSBhbHNvIGhhdmUgdG8gY29weSB0aGUgYm9keSBub2RlIHNvIGl0IGlzIHNvbWV0aGluZyB3ZSBjYW4gbW9kaWZ5LlxuICAgICAgaWYgKHRvcENhbmRpZGF0ZSA9PT0gbnVsbCB8fCB0b3BDYW5kaWRhdGUudGFnTmFtZSA9PT0gXCJCT0RZXCIpIHtcbiAgICAgICAgLy8gTW92ZSBhbGwgb2YgdGhlIHBhZ2UncyBjaGlsZHJlbiBpbnRvIHRvcENhbmRpZGF0ZVxuICAgICAgICB0b3BDYW5kaWRhdGUgPSBkb2MuY3JlYXRlRWxlbWVudChcIkRJVlwiKTtcbiAgICAgICAgbmVlZGVkVG9DcmVhdGVUb3BDYW5kaWRhdGUgPSB0cnVlO1xuICAgICAgICAvLyBNb3ZlIGV2ZXJ5dGhpbmcgKG5vdCBqdXN0IGVsZW1lbnRzLCBhbHNvIHRleHQgbm9kZXMgZXRjLikgaW50byB0aGUgY29udGFpbmVyXG4gICAgICAgIC8vIHNvIHdlIGV2ZW4gaW5jbHVkZSB0ZXh0IGRpcmVjdGx5IGluIHRoZSBib2R5OlxuICAgICAgICB3aGlsZSAocGFnZS5maXJzdENoaWxkKSB7XG4gICAgICAgICAgdGhpcy5sb2coXCJNb3ZpbmcgY2hpbGQgb3V0OlwiLCBwYWdlLmZpcnN0Q2hpbGQpO1xuICAgICAgICAgIHRvcENhbmRpZGF0ZS5hcHBlbmRDaGlsZChwYWdlLmZpcnN0Q2hpbGQpO1xuICAgICAgICB9XG5cbiAgICAgICAgcGFnZS5hcHBlbmRDaGlsZCh0b3BDYW5kaWRhdGUpO1xuXG4gICAgICAgIHRoaXMuX2luaXRpYWxpemVOb2RlKHRvcENhbmRpZGF0ZSk7XG4gICAgICB9IGVsc2UgaWYgKHRvcENhbmRpZGF0ZSkge1xuICAgICAgICAvLyBGaW5kIGEgYmV0dGVyIHRvcCBjYW5kaWRhdGUgbm9kZSBpZiBpdCBjb250YWlucyAoYXQgbGVhc3QgdGhyZWUpIG5vZGVzIHdoaWNoIGJlbG9uZyB0byBgdG9wQ2FuZGlkYXRlc2AgYXJyYXlcbiAgICAgICAgLy8gYW5kIHdob3NlIHNjb3JlcyBhcmUgcXVpdGUgY2xvc2VkIHdpdGggY3VycmVudCBgdG9wQ2FuZGlkYXRlYCBub2RlLlxuICAgICAgICB2YXIgYWx0ZXJuYXRpdmVDYW5kaWRhdGVBbmNlc3RvcnMgPSBbXTtcbiAgICAgICAgZm9yICh2YXIgaSA9IDE7IGkgPCB0b3BDYW5kaWRhdGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgdG9wQ2FuZGlkYXRlc1tpXS5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmUgL1xuICAgICAgICAgICAgICB0b3BDYW5kaWRhdGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlID49XG4gICAgICAgICAgICAwLjc1XG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICBhbHRlcm5hdGl2ZUNhbmRpZGF0ZUFuY2VzdG9ycy5wdXNoKFxuICAgICAgICAgICAgICB0aGlzLl9nZXROb2RlQW5jZXN0b3JzKHRvcENhbmRpZGF0ZXNbaV0pXG4gICAgICAgICAgICApO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICB2YXIgTUlOSU1VTV9UT1BDQU5ESURBVEVTID0gMztcbiAgICAgICAgaWYgKGFsdGVybmF0aXZlQ2FuZGlkYXRlQW5jZXN0b3JzLmxlbmd0aCA+PSBNSU5JTVVNX1RPUENBTkRJREFURVMpIHtcbiAgICAgICAgICBwYXJlbnRPZlRvcENhbmRpZGF0ZSA9IHRvcENhbmRpZGF0ZS5wYXJlbnROb2RlO1xuICAgICAgICAgIHdoaWxlIChwYXJlbnRPZlRvcENhbmRpZGF0ZS50YWdOYW1lICE9PSBcIkJPRFlcIikge1xuICAgICAgICAgICAgdmFyIGxpc3RzQ29udGFpbmluZ1RoaXNBbmNlc3RvciA9IDA7XG4gICAgICAgICAgICBmb3IgKFxuICAgICAgICAgICAgICB2YXIgYW5jZXN0b3JJbmRleCA9IDA7XG4gICAgICAgICAgICAgIGFuY2VzdG9ySW5kZXggPCBhbHRlcm5hdGl2ZUNhbmRpZGF0ZUFuY2VzdG9ycy5sZW5ndGggJiZcbiAgICAgICAgICAgICAgbGlzdHNDb250YWluaW5nVGhpc0FuY2VzdG9yIDwgTUlOSU1VTV9UT1BDQU5ESURBVEVTO1xuICAgICAgICAgICAgICBhbmNlc3RvckluZGV4KytcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICBsaXN0c0NvbnRhaW5pbmdUaGlzQW5jZXN0b3IgKz0gTnVtYmVyKFxuICAgICAgICAgICAgICAgIGFsdGVybmF0aXZlQ2FuZGlkYXRlQW5jZXN0b3JzW2FuY2VzdG9ySW5kZXhdLmluY2x1ZGVzKFxuICAgICAgICAgICAgICAgICAgcGFyZW50T2ZUb3BDYW5kaWRhdGVcbiAgICAgICAgICAgICAgICApXG4gICAgICAgICAgICAgICk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAobGlzdHNDb250YWluaW5nVGhpc0FuY2VzdG9yID49IE1JTklNVU1fVE9QQ0FORElEQVRFUykge1xuICAgICAgICAgICAgICB0b3BDYW5kaWRhdGUgPSBwYXJlbnRPZlRvcENhbmRpZGF0ZTtcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBwYXJlbnRPZlRvcENhbmRpZGF0ZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlLnBhcmVudE5vZGU7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmICghdG9wQ2FuZGlkYXRlLnJlYWRhYmlsaXR5KSB7XG4gICAgICAgICAgdGhpcy5faW5pdGlhbGl6ZU5vZGUodG9wQ2FuZGlkYXRlKTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIEJlY2F1c2Ugb2Ygb3VyIGJvbnVzIHN5c3RlbSwgcGFyZW50cyBvZiBjYW5kaWRhdGVzIG1pZ2h0IGhhdmUgc2NvcmVzXG4gICAgICAgIC8vIHRoZW1zZWx2ZXMuIFRoZXkgZ2V0IGhhbGYgb2YgdGhlIG5vZGUuIFRoZXJlIHdvbid0IGJlIG5vZGVzIHdpdGggaGlnaGVyXG4gICAgICAgIC8vIHNjb3JlcyB0aGFuIG91ciB0b3BDYW5kaWRhdGUsIGJ1dCBpZiB3ZSBzZWUgdGhlIHNjb3JlIGdvaW5nICp1cCogaW4gdGhlIGZpcnN0XG4gICAgICAgIC8vIGZldyBzdGVwcyB1cCB0aGUgdHJlZSwgdGhhdCdzIGEgZGVjZW50IHNpZ24gdGhhdCB0aGVyZSBtaWdodCBiZSBtb3JlIGNvbnRlbnRcbiAgICAgICAgLy8gbHVya2luZyBpbiBvdGhlciBwbGFjZXMgdGhhdCB3ZSB3YW50IHRvIHVuaWZ5IGluLiBUaGUgc2libGluZyBzdHVmZlxuICAgICAgICAvLyBiZWxvdyBkb2VzIHNvbWUgb2YgdGhhdCAtIGJ1dCBvbmx5IGlmIHdlJ3ZlIGxvb2tlZCBoaWdoIGVub3VnaCB1cCB0aGUgRE9NXG4gICAgICAgIC8vIHRyZWUuXG4gICAgICAgIHBhcmVudE9mVG9wQ2FuZGlkYXRlID0gdG9wQ2FuZGlkYXRlLnBhcmVudE5vZGU7XG4gICAgICAgIHZhciBsYXN0U2NvcmUgPSB0b3BDYW5kaWRhdGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlO1xuICAgICAgICAvLyBUaGUgc2NvcmVzIHNob3VsZG4ndCBnZXQgdG9vIGxvdy5cbiAgICAgICAgdmFyIHNjb3JlVGhyZXNob2xkID0gbGFzdFNjb3JlIC8gMztcbiAgICAgICAgd2hpbGUgKHBhcmVudE9mVG9wQ2FuZGlkYXRlLnRhZ05hbWUgIT09IFwiQk9EWVwiKSB7XG4gICAgICAgICAgaWYgKCFwYXJlbnRPZlRvcENhbmRpZGF0ZS5yZWFkYWJpbGl0eSkge1xuICAgICAgICAgICAgcGFyZW50T2ZUb3BDYW5kaWRhdGUgPSBwYXJlbnRPZlRvcENhbmRpZGF0ZS5wYXJlbnROb2RlO1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuICAgICAgICAgIHZhciBwYXJlbnRTY29yZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlLnJlYWRhYmlsaXR5LmNvbnRlbnRTY29yZTtcbiAgICAgICAgICBpZiAocGFyZW50U2NvcmUgPCBzY29yZVRocmVzaG9sZCkge1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChwYXJlbnRTY29yZSA+IGxhc3RTY29yZSkge1xuICAgICAgICAgICAgLy8gQWxyaWdodCEgV2UgZm91bmQgYSBiZXR0ZXIgcGFyZW50IHRvIHVzZS5cbiAgICAgICAgICAgIHRvcENhbmRpZGF0ZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICAgIGxhc3RTY29yZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlLnJlYWRhYmlsaXR5LmNvbnRlbnRTY29yZTtcbiAgICAgICAgICBwYXJlbnRPZlRvcENhbmRpZGF0ZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlLnBhcmVudE5vZGU7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBJZiB0aGUgdG9wIGNhbmRpZGF0ZSBpcyB0aGUgb25seSBjaGlsZCwgdXNlIHBhcmVudCBpbnN0ZWFkLiBUaGlzIHdpbGwgaGVscCBzaWJsaW5nXG4gICAgICAgIC8vIGpvaW5pbmcgbG9naWMgd2hlbiBhZGphY2VudCBjb250ZW50IGlzIGFjdHVhbGx5IGxvY2F0ZWQgaW4gcGFyZW50J3Mgc2libGluZyBub2RlLlxuICAgICAgICBwYXJlbnRPZlRvcENhbmRpZGF0ZSA9IHRvcENhbmRpZGF0ZS5wYXJlbnROb2RlO1xuICAgICAgICB3aGlsZSAoXG4gICAgICAgICAgcGFyZW50T2ZUb3BDYW5kaWRhdGUudGFnTmFtZSAhPSBcIkJPRFlcIiAmJlxuICAgICAgICAgIHBhcmVudE9mVG9wQ2FuZGlkYXRlLmNoaWxkcmVuLmxlbmd0aCA9PSAxXG4gICAgICAgICkge1xuICAgICAgICAgIHRvcENhbmRpZGF0ZSA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlO1xuICAgICAgICAgIHBhcmVudE9mVG9wQ2FuZGlkYXRlID0gdG9wQ2FuZGlkYXRlLnBhcmVudE5vZGU7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKCF0b3BDYW5kaWRhdGUucmVhZGFiaWxpdHkpIHtcbiAgICAgICAgICB0aGlzLl9pbml0aWFsaXplTm9kZSh0b3BDYW5kaWRhdGUpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIE5vdyB0aGF0IHdlIGhhdmUgdGhlIHRvcCBjYW5kaWRhdGUsIGxvb2sgdGhyb3VnaCBpdHMgc2libGluZ3MgZm9yIGNvbnRlbnRcbiAgICAgIC8vIHRoYXQgbWlnaHQgYWxzbyBiZSByZWxhdGVkLiBUaGluZ3MgbGlrZSBwcmVhbWJsZXMsIGNvbnRlbnQgc3BsaXQgYnkgYWRzXG4gICAgICAvLyB0aGF0IHdlIHJlbW92ZWQsIGV0Yy5cbiAgICAgIHZhciBhcnRpY2xlQ29udGVudCA9IGRvYy5jcmVhdGVFbGVtZW50KFwiRElWXCIpO1xuICAgICAgaWYgKGlzUGFnaW5nKSB7XG4gICAgICAgIGFydGljbGVDb250ZW50LmlkID0gXCJyZWFkYWJpbGl0eS1jb250ZW50XCI7XG4gICAgICB9XG5cbiAgICAgIHZhciBzaWJsaW5nU2NvcmVUaHJlc2hvbGQgPSBNYXRoLm1heChcbiAgICAgICAgMTAsXG4gICAgICAgIHRvcENhbmRpZGF0ZS5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmUgKiAwLjJcbiAgICAgICk7XG4gICAgICAvLyBLZWVwIHBvdGVudGlhbCB0b3AgY2FuZGlkYXRlJ3MgcGFyZW50IG5vZGUgdG8gdHJ5IHRvIGdldCB0ZXh0IGRpcmVjdGlvbiBvZiBpdCBsYXRlci5cbiAgICAgIHBhcmVudE9mVG9wQ2FuZGlkYXRlID0gdG9wQ2FuZGlkYXRlLnBhcmVudE5vZGU7XG4gICAgICB2YXIgc2libGluZ3MgPSBwYXJlbnRPZlRvcENhbmRpZGF0ZS5jaGlsZHJlbjtcblxuICAgICAgZm9yICh2YXIgcyA9IDAsIHNsID0gc2libGluZ3MubGVuZ3RoOyBzIDwgc2w7IHMrKykge1xuICAgICAgICB2YXIgc2libGluZyA9IHNpYmxpbmdzW3NdO1xuICAgICAgICB2YXIgYXBwZW5kID0gZmFsc2U7XG5cbiAgICAgICAgdGhpcy5sb2coXG4gICAgICAgICAgXCJMb29raW5nIGF0IHNpYmxpbmcgbm9kZTpcIixcbiAgICAgICAgICBzaWJsaW5nLFxuICAgICAgICAgIHNpYmxpbmcucmVhZGFiaWxpdHlcbiAgICAgICAgICAgID8gXCJ3aXRoIHNjb3JlIFwiICsgc2libGluZy5yZWFkYWJpbGl0eS5jb250ZW50U2NvcmVcbiAgICAgICAgICAgIDogXCJcIlxuICAgICAgICApO1xuICAgICAgICB0aGlzLmxvZyhcbiAgICAgICAgICBcIlNpYmxpbmcgaGFzIHNjb3JlXCIsXG4gICAgICAgICAgc2libGluZy5yZWFkYWJpbGl0eSA/IHNpYmxpbmcucmVhZGFiaWxpdHkuY29udGVudFNjb3JlIDogXCJVbmtub3duXCJcbiAgICAgICAgKTtcblxuICAgICAgICBpZiAoc2libGluZyA9PT0gdG9wQ2FuZGlkYXRlKSB7XG4gICAgICAgICAgYXBwZW5kID0gdHJ1ZTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB2YXIgY29udGVudEJvbnVzID0gMDtcblxuICAgICAgICAgIC8vIEdpdmUgYSBib251cyBpZiBzaWJsaW5nIG5vZGVzIGFuZCB0b3AgY2FuZGlkYXRlcyBoYXZlIHRoZSBleGFtcGxlIHNhbWUgY2xhc3NuYW1lXG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgc2libGluZy5jbGFzc05hbWUgPT09IHRvcENhbmRpZGF0ZS5jbGFzc05hbWUgJiZcbiAgICAgICAgICAgIHRvcENhbmRpZGF0ZS5jbGFzc05hbWUgIT09IFwiXCJcbiAgICAgICAgICApIHtcbiAgICAgICAgICAgIGNvbnRlbnRCb251cyArPSB0b3BDYW5kaWRhdGUucmVhZGFiaWxpdHkuY29udGVudFNjb3JlICogMC4yO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgIHNpYmxpbmcucmVhZGFiaWxpdHkgJiZcbiAgICAgICAgICAgIHNpYmxpbmcucmVhZGFiaWxpdHkuY29udGVudFNjb3JlICsgY29udGVudEJvbnVzID49XG4gICAgICAgICAgICAgIHNpYmxpbmdTY29yZVRocmVzaG9sZFxuICAgICAgICAgICkge1xuICAgICAgICAgICAgYXBwZW5kID0gdHJ1ZTtcbiAgICAgICAgICB9IGVsc2UgaWYgKHNpYmxpbmcubm9kZU5hbWUgPT09IFwiUFwiKSB7XG4gICAgICAgICAgICB2YXIgbGlua0RlbnNpdHkgPSB0aGlzLl9nZXRMaW5rRGVuc2l0eShzaWJsaW5nKTtcbiAgICAgICAgICAgIHZhciBub2RlQ29udGVudCA9IHRoaXMuX2dldElubmVyVGV4dChzaWJsaW5nKTtcbiAgICAgICAgICAgIHZhciBub2RlTGVuZ3RoID0gbm9kZUNvbnRlbnQubGVuZ3RoO1xuXG4gICAgICAgICAgICBpZiAobm9kZUxlbmd0aCA+IDgwICYmIGxpbmtEZW5zaXR5IDwgMC4yNSkge1xuICAgICAgICAgICAgICBhcHBlbmQgPSB0cnVlO1xuICAgICAgICAgICAgfSBlbHNlIGlmIChcbiAgICAgICAgICAgICAgbm9kZUxlbmd0aCA8IDgwICYmXG4gICAgICAgICAgICAgIG5vZGVMZW5ndGggPiAwICYmXG4gICAgICAgICAgICAgIGxpbmtEZW5zaXR5ID09PSAwICYmXG4gICAgICAgICAgICAgIG5vZGVDb250ZW50LnNlYXJjaCgvXFwuKCB8JCkvKSAhPT0gLTFcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICBhcHBlbmQgPSB0cnVlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChhcHBlbmQpIHtcbiAgICAgICAgICB0aGlzLmxvZyhcIkFwcGVuZGluZyBub2RlOlwiLCBzaWJsaW5nKTtcblxuICAgICAgICAgIGlmICghdGhpcy5BTFRFUl9UT19ESVZfRVhDRVBUSU9OUy5pbmNsdWRlcyhzaWJsaW5nLm5vZGVOYW1lKSkge1xuICAgICAgICAgICAgLy8gV2UgaGF2ZSBhIG5vZGUgdGhhdCBpc24ndCBhIGNvbW1vbiBibG9jayBsZXZlbCBlbGVtZW50LCBsaWtlIGEgZm9ybSBvciB0ZCB0YWcuXG4gICAgICAgICAgICAvLyBUdXJuIGl0IGludG8gYSBkaXYgc28gaXQgZG9lc24ndCBnZXQgZmlsdGVyZWQgb3V0IGxhdGVyIGJ5IGFjY2lkZW50LlxuICAgICAgICAgICAgdGhpcy5sb2coXCJBbHRlcmluZyBzaWJsaW5nOlwiLCBzaWJsaW5nLCBcInRvIGRpdi5cIik7XG5cbiAgICAgICAgICAgIHNpYmxpbmcgPSB0aGlzLl9zZXROb2RlVGFnKHNpYmxpbmcsIFwiRElWXCIpO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIGFydGljbGVDb250ZW50LmFwcGVuZENoaWxkKHNpYmxpbmcpO1xuICAgICAgICAgIC8vIEZldGNoIGNoaWxkcmVuIGFnYWluIHRvIG1ha2UgaXQgY29tcGF0aWJsZVxuICAgICAgICAgIC8vIHdpdGggRE9NIHBhcnNlcnMgd2l0aG91dCBsaXZlIGNvbGxlY3Rpb24gc3VwcG9ydC5cbiAgICAgICAgICBzaWJsaW5ncyA9IHBhcmVudE9mVG9wQ2FuZGlkYXRlLmNoaWxkcmVuO1xuICAgICAgICAgIC8vIHNpYmxpbmdzIGlzIGEgcmVmZXJlbmNlIHRvIHRoZSBjaGlsZHJlbiBhcnJheSwgYW5kXG4gICAgICAgICAgLy8gc2libGluZyBpcyByZW1vdmVkIGZyb20gdGhlIGFycmF5IHdoZW4gd2UgY2FsbCBhcHBlbmRDaGlsZCgpLlxuICAgICAgICAgIC8vIEFzIGEgcmVzdWx0LCB3ZSBtdXN0IHJldmlzaXQgdGhpcyBpbmRleCBzaW5jZSB0aGUgbm9kZXNcbiAgICAgICAgICAvLyBoYXZlIGJlZW4gc2hpZnRlZC5cbiAgICAgICAgICBzIC09IDE7XG4gICAgICAgICAgc2wgLT0gMTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5fZGVidWcpIHtcbiAgICAgICAgdGhpcy5sb2coXCJBcnRpY2xlIGNvbnRlbnQgcHJlLXByZXA6IFwiICsgYXJ0aWNsZUNvbnRlbnQuaW5uZXJIVE1MKTtcbiAgICAgIH1cbiAgICAgIC8vIFNvIHdlIGhhdmUgYWxsIG9mIHRoZSBjb250ZW50IHRoYXQgd2UgbmVlZC4gTm93IHdlIGNsZWFuIGl0IHVwIGZvciBwcmVzZW50YXRpb24uXG4gICAgICB0aGlzLl9wcmVwQXJ0aWNsZShhcnRpY2xlQ29udGVudCk7XG4gICAgICBpZiAodGhpcy5fZGVidWcpIHtcbiAgICAgICAgdGhpcy5sb2coXCJBcnRpY2xlIGNvbnRlbnQgcG9zdC1wcmVwOiBcIiArIGFydGljbGVDb250ZW50LmlubmVySFRNTCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChuZWVkZWRUb0NyZWF0ZVRvcENhbmRpZGF0ZSkge1xuICAgICAgICAvLyBXZSBhbHJlYWR5IGNyZWF0ZWQgYSBmYWtlIGRpdiB0aGluZywgYW5kIHRoZXJlIHdvdWxkbid0IGhhdmUgYmVlbiBhbnkgc2libGluZ3MgbGVmdFxuICAgICAgICAvLyBmb3IgdGhlIHByZXZpb3VzIGxvb3AsIHNvIHRoZXJlJ3Mgbm8gcG9pbnQgdHJ5aW5nIHRvIGNyZWF0ZSBhIG5ldyBkaXYsIGFuZCB0aGVuXG4gICAgICAgIC8vIG1vdmUgYWxsIHRoZSBjaGlsZHJlbiBvdmVyLiBKdXN0IGFzc2lnbiBJRHMgYW5kIGNsYXNzIG5hbWVzIGhlcmUuIE5vIG5lZWQgdG8gYXBwZW5kXG4gICAgICAgIC8vIGJlY2F1c2UgdGhhdCBhbHJlYWR5IGhhcHBlbmVkIGFueXdheS5cbiAgICAgICAgdG9wQ2FuZGlkYXRlLmlkID0gXCJyZWFkYWJpbGl0eS1wYWdlLTFcIjtcbiAgICAgICAgdG9wQ2FuZGlkYXRlLmNsYXNzTmFtZSA9IFwicGFnZVwiO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdmFyIGRpdiA9IGRvYy5jcmVhdGVFbGVtZW50KFwiRElWXCIpO1xuICAgICAgICBkaXYuaWQgPSBcInJlYWRhYmlsaXR5LXBhZ2UtMVwiO1xuICAgICAgICBkaXYuY2xhc3NOYW1lID0gXCJwYWdlXCI7XG4gICAgICAgIHdoaWxlIChhcnRpY2xlQ29udGVudC5maXJzdENoaWxkKSB7XG4gICAgICAgICAgZGl2LmFwcGVuZENoaWxkKGFydGljbGVDb250ZW50LmZpcnN0Q2hpbGQpO1xuICAgICAgICB9XG4gICAgICAgIGFydGljbGVDb250ZW50LmFwcGVuZENoaWxkKGRpdik7XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLl9kZWJ1Zykge1xuICAgICAgICB0aGlzLmxvZyhcIkFydGljbGUgY29udGVudCBhZnRlciBwYWdpbmc6IFwiICsgYXJ0aWNsZUNvbnRlbnQuaW5uZXJIVE1MKTtcbiAgICAgIH1cblxuICAgICAgdmFyIHBhcnNlU3VjY2Vzc2Z1bCA9IHRydWU7XG5cbiAgICAgIC8vIE5vdyB0aGF0IHdlJ3ZlIGdvbmUgdGhyb3VnaCB0aGUgZnVsbCBhbGdvcml0aG0sIGNoZWNrIHRvIHNlZSBpZlxuICAgICAgLy8gd2UgZ290IGFueSBtZWFuaW5nZnVsIGNvbnRlbnQuIElmIHdlIGRpZG4ndCwgd2UgbWF5IG5lZWQgdG8gcmUtcnVuXG4gICAgICAvLyBncmFiQXJ0aWNsZSB3aXRoIGRpZmZlcmVudCBmbGFncyBzZXQuIFRoaXMgZ2l2ZXMgdXMgYSBoaWdoZXIgbGlrZWxpaG9vZCBvZlxuICAgICAgLy8gZmluZGluZyB0aGUgY29udGVudCwgYW5kIHRoZSBzaWV2ZSBhcHByb2FjaCBnaXZlcyB1cyBhIGhpZ2hlciBsaWtlbGlob29kIG9mXG4gICAgICAvLyBmaW5kaW5nIHRoZSAtcmlnaHQtIGNvbnRlbnQuXG4gICAgICB2YXIgdGV4dExlbmd0aCA9IHRoaXMuX2dldElubmVyVGV4dChhcnRpY2xlQ29udGVudCwgdHJ1ZSkubGVuZ3RoO1xuICAgICAgaWYgKHRleHRMZW5ndGggPCB0aGlzLl9jaGFyVGhyZXNob2xkKSB7XG4gICAgICAgIHBhcnNlU3VjY2Vzc2Z1bCA9IGZhbHNlO1xuICAgICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tdW5zYW5pdGl6ZWQvcHJvcGVydHlcbiAgICAgICAgcGFnZS5pbm5lckhUTUwgPSBwYWdlQ2FjaGVIdG1sO1xuXG4gICAgICAgIHRoaXMuX2F0dGVtcHRzLnB1c2goe1xuICAgICAgICAgIGFydGljbGVDb250ZW50LFxuICAgICAgICAgIHRleHRMZW5ndGgsXG4gICAgICAgIH0pO1xuXG4gICAgICAgIGlmICh0aGlzLl9mbGFnSXNBY3RpdmUodGhpcy5GTEFHX1NUUklQX1VOTElLRUxZUykpIHtcbiAgICAgICAgICB0aGlzLl9yZW1vdmVGbGFnKHRoaXMuRkxBR19TVFJJUF9VTkxJS0VMWVMpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMuX2ZsYWdJc0FjdGl2ZSh0aGlzLkZMQUdfV0VJR0hUX0NMQVNTRVMpKSB7XG4gICAgICAgICAgdGhpcy5fcmVtb3ZlRmxhZyh0aGlzLkZMQUdfV0VJR0hUX0NMQVNTRVMpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMuX2ZsYWdJc0FjdGl2ZSh0aGlzLkZMQUdfQ0xFQU5fQ09ORElUSU9OQUxMWSkpIHtcbiAgICAgICAgICB0aGlzLl9yZW1vdmVGbGFnKHRoaXMuRkxBR19DTEVBTl9DT05ESVRJT05BTExZKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAvLyBObyBsdWNrIGFmdGVyIHJlbW92aW5nIGZsYWdzLCBqdXN0IHJldHVybiB0aGUgbG9uZ2VzdCB0ZXh0IHdlIGZvdW5kIGR1cmluZyB0aGUgZGlmZmVyZW50IGxvb3BzXG4gICAgICAgICAgdGhpcy5fYXR0ZW1wdHMuc29ydChmdW5jdGlvbiAoYSwgYikge1xuICAgICAgICAgICAgcmV0dXJuIGIudGV4dExlbmd0aCAtIGEudGV4dExlbmd0aDtcbiAgICAgICAgICB9KTtcblxuICAgICAgICAgIC8vIEJ1dCBmaXJzdCBjaGVjayBpZiB3ZSBhY3R1YWxseSBoYXZlIHNvbWV0aGluZ1xuICAgICAgICAgIGlmICghdGhpcy5fYXR0ZW1wdHNbMF0udGV4dExlbmd0aCkge1xuICAgICAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgYXJ0aWNsZUNvbnRlbnQgPSB0aGlzLl9hdHRlbXB0c1swXS5hcnRpY2xlQ29udGVudDtcbiAgICAgICAgICBwYXJzZVN1Y2Nlc3NmdWwgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChwYXJzZVN1Y2Nlc3NmdWwpIHtcbiAgICAgICAgLy8gRmluZCBvdXQgdGV4dCBkaXJlY3Rpb24gZnJvbSBhbmNlc3RvcnMgb2YgZmluYWwgdG9wIGNhbmRpZGF0ZS5cbiAgICAgICAgdmFyIGFuY2VzdG9ycyA9IFtwYXJlbnRPZlRvcENhbmRpZGF0ZSwgdG9wQ2FuZGlkYXRlXS5jb25jYXQoXG4gICAgICAgICAgdGhpcy5fZ2V0Tm9kZUFuY2VzdG9ycyhwYXJlbnRPZlRvcENhbmRpZGF0ZSlcbiAgICAgICAgKTtcbiAgICAgICAgdGhpcy5fc29tZU5vZGUoYW5jZXN0b3JzLCBmdW5jdGlvbiAoYW5jZXN0b3IpIHtcbiAgICAgICAgICBpZiAoIWFuY2VzdG9yLnRhZ05hbWUpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICB9XG4gICAgICAgICAgdmFyIGFydGljbGVEaXIgPSBhbmNlc3Rvci5nZXRBdHRyaWJ1dGUoXCJkaXJcIik7XG4gICAgICAgICAgaWYgKGFydGljbGVEaXIpIHtcbiAgICAgICAgICAgIHRoaXMuX2FydGljbGVEaXIgPSBhcnRpY2xlRGlyO1xuICAgICAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICAgICAgfVxuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybiBhcnRpY2xlQ29udGVudDtcbiAgICAgIH1cbiAgICB9XG4gIH0sXG5cbiAgLyoqXG4gICAqIENvbnZlcnRzIHNvbWUgb2YgdGhlIGNvbW1vbiBIVE1MIGVudGl0aWVzIGluIHN0cmluZyB0byB0aGVpciBjb3JyZXNwb25kaW5nIGNoYXJhY3RlcnMuXG4gICAqXG4gICAqIEBwYXJhbSBzdHIge3N0cmluZ30gLSBhIHN0cmluZyB0byB1bmVzY2FwZS5cbiAgICogQHJldHVybiBzdHJpbmcgd2l0aG91dCBIVE1MIGVudGl0eS5cbiAgICovXG4gIF91bmVzY2FwZUh0bWxFbnRpdGllcyhzdHIpIHtcbiAgICBpZiAoIXN0cikge1xuICAgICAgcmV0dXJuIHN0cjtcbiAgICB9XG5cbiAgICB2YXIgaHRtbEVzY2FwZU1hcCA9IHRoaXMuSFRNTF9FU0NBUEVfTUFQO1xuICAgIHJldHVybiBzdHJcbiAgICAgIC5yZXBsYWNlKC8mKHF1b3R8YW1wfGFwb3N8bHR8Z3QpOy9nLCBmdW5jdGlvbiAoXywgdGFnKSB7XG4gICAgICAgIHJldHVybiBodG1sRXNjYXBlTWFwW3RhZ107XG4gICAgICB9KVxuICAgICAgLnJlcGxhY2UoLyYjKD86eChbMC05YS1mXSspfChbMC05XSspKTsvZ2ksIGZ1bmN0aW9uIChfLCBoZXgsIG51bVN0cikge1xuICAgICAgICB2YXIgbnVtID0gcGFyc2VJbnQoaGV4IHx8IG51bVN0ciwgaGV4ID8gMTYgOiAxMCk7XG5cbiAgICAgICAgLy8gdGhlc2UgY2hhcmFjdGVyIHJlZmVyZW5jZXMgYXJlIHJlcGxhY2VkIGJ5IGEgY29uZm9ybWluZyBIVE1MIHBhcnNlclxuICAgICAgICBpZiAobnVtID09IDAgfHwgbnVtID4gMHgxMGZmZmYgfHwgKG51bSA+PSAweGQ4MDAgJiYgbnVtIDw9IDB4ZGZmZikpIHtcbiAgICAgICAgICBudW0gPSAweGZmZmQ7XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gU3RyaW5nLmZyb21Db2RlUG9pbnQobnVtKTtcbiAgICAgIH0pO1xuICB9LFxuXG4gIC8qKlxuICAgKiBUcnkgdG8gZXh0cmFjdCBtZXRhZGF0YSBmcm9tIEpTT04tTEQgb2JqZWN0LlxuICAgKiBGb3Igbm93LCBvbmx5IFNjaGVtYS5vcmcgb2JqZWN0cyBvZiB0eXBlIEFydGljbGUgb3IgaXRzIHN1YnR5cGVzIGFyZSBzdXBwb3J0ZWQuXG4gICAqIEByZXR1cm4gT2JqZWN0IHdpdGggYW55IG1ldGFkYXRhIHRoYXQgY291bGQgYmUgZXh0cmFjdGVkIChwb3NzaWJseSBub25lKVxuICAgKi9cbiAgX2dldEpTT05MRChkb2MpIHtcbiAgICB2YXIgc2NyaXB0cyA9IHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhkb2MsIFtcInNjcmlwdFwiXSk7XG5cbiAgICB2YXIgbWV0YWRhdGE7XG5cbiAgICB0aGlzLl9mb3JFYWNoTm9kZShzY3JpcHRzLCBmdW5jdGlvbiAoanNvbkxkRWxlbWVudCkge1xuICAgICAgaWYgKFxuICAgICAgICAhbWV0YWRhdGEgJiZcbiAgICAgICAganNvbkxkRWxlbWVudC5nZXRBdHRyaWJ1dGUoXCJ0eXBlXCIpID09PSBcImFwcGxpY2F0aW9uL2xkK2pzb25cIlxuICAgICAgKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgLy8gU3RyaXAgQ0RBVEEgbWFya2VycyBpZiBwcmVzZW50XG4gICAgICAgICAgdmFyIGNvbnRlbnQgPSBqc29uTGRFbGVtZW50LnRleHRDb250ZW50LnJlcGxhY2UoXG4gICAgICAgICAgICAvXlxccyo8IVxcW0NEQVRBXFxbfFxcXVxcXT5cXHMqJC9nLFxuICAgICAgICAgICAgXCJcIlxuICAgICAgICAgICk7XG4gICAgICAgICAgdmFyIHBhcnNlZCA9IEpTT04ucGFyc2UoY29udGVudCk7XG5cbiAgICAgICAgICBpZiAoQXJyYXkuaXNBcnJheShwYXJzZWQpKSB7XG4gICAgICAgICAgICBwYXJzZWQgPSBwYXJzZWQuZmluZChpdCA9PiB7XG4gICAgICAgICAgICAgIHJldHVybiAoXG4gICAgICAgICAgICAgICAgaXRbXCJAdHlwZVwiXSAmJlxuICAgICAgICAgICAgICAgIGl0W1wiQHR5cGVcIl0ubWF0Y2godGhpcy5SRUdFWFBTLmpzb25MZEFydGljbGVUeXBlcylcbiAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgaWYgKCFwYXJzZWQpIHtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cblxuICAgICAgICAgIHZhciBzY2hlbWFEb3RPcmdSZWdleCA9IC9eaHR0cHM/XFw6XFwvXFwvc2NoZW1hXFwub3JnXFwvPyQvO1xuICAgICAgICAgIHZhciBtYXRjaGVzID1cbiAgICAgICAgICAgICh0eXBlb2YgcGFyc2VkW1wiQGNvbnRleHRcIl0gPT09IFwic3RyaW5nXCIgJiZcbiAgICAgICAgICAgICAgcGFyc2VkW1wiQGNvbnRleHRcIl0ubWF0Y2goc2NoZW1hRG90T3JnUmVnZXgpKSB8fFxuICAgICAgICAgICAgKHR5cGVvZiBwYXJzZWRbXCJAY29udGV4dFwiXSA9PT0gXCJvYmplY3RcIiAmJlxuICAgICAgICAgICAgICB0eXBlb2YgcGFyc2VkW1wiQGNvbnRleHRcIl1bXCJAdm9jYWJcIl0gPT0gXCJzdHJpbmdcIiAmJlxuICAgICAgICAgICAgICBwYXJzZWRbXCJAY29udGV4dFwiXVtcIkB2b2NhYlwiXS5tYXRjaChzY2hlbWFEb3RPcmdSZWdleCkpO1xuXG4gICAgICAgICAgaWYgKCFtYXRjaGVzKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgaWYgKCFwYXJzZWRbXCJAdHlwZVwiXSAmJiBBcnJheS5pc0FycmF5KHBhcnNlZFtcIkBncmFwaFwiXSkpIHtcbiAgICAgICAgICAgIHBhcnNlZCA9IHBhcnNlZFtcIkBncmFwaFwiXS5maW5kKGl0ID0+IHtcbiAgICAgICAgICAgICAgcmV0dXJuIChpdFtcIkB0eXBlXCJdIHx8IFwiXCIpLm1hdGNoKHRoaXMuUkVHRVhQUy5qc29uTGRBcnRpY2xlVHlwZXMpO1xuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgIXBhcnNlZCB8fFxuICAgICAgICAgICAgIXBhcnNlZFtcIkB0eXBlXCJdIHx8XG4gICAgICAgICAgICAhcGFyc2VkW1wiQHR5cGVcIl0ubWF0Y2godGhpcy5SRUdFWFBTLmpzb25MZEFydGljbGVUeXBlcylcbiAgICAgICAgICApIHtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBtZXRhZGF0YSA9IHt9O1xuXG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgdHlwZW9mIHBhcnNlZC5uYW1lID09PSBcInN0cmluZ1wiICYmXG4gICAgICAgICAgICB0eXBlb2YgcGFyc2VkLmhlYWRsaW5lID09PSBcInN0cmluZ1wiICYmXG4gICAgICAgICAgICBwYXJzZWQubmFtZSAhPT0gcGFyc2VkLmhlYWRsaW5lXG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICAvLyB3ZSBoYXZlIGJvdGggbmFtZSBhbmQgaGVhZGxpbmUgZWxlbWVudCBpbiB0aGUgSlNPTi1MRC4gVGhleSBzaG91bGQgYm90aCBiZSB0aGUgc2FtZSBidXQgc29tZSB3ZWJzaXRlcyBsaWtlIGFrdHVhbG5lLmN6XG4gICAgICAgICAgICAvLyBwdXQgdGhlaXIgb3duIG5hbWUgaW50byBcIm5hbWVcIiBhbmQgdGhlIGFydGljbGUgdGl0bGUgdG8gXCJoZWFkbGluZVwiIHdoaWNoIGNvbmZ1c2VzIFJlYWRhYmlsaXR5LiBTbyB3ZSB0cnkgdG8gY2hlY2sgaWYgZWl0aGVyXG4gICAgICAgICAgICAvLyBcIm5hbWVcIiBvciBcImhlYWRsaW5lXCIgY2xvc2VseSBtYXRjaGVzIHRoZSBodG1sIHRpdGxlLCBhbmQgaWYgc28sIHVzZSB0aGF0IG9uZS4gSWYgbm90LCB0aGVuIHdlIHVzZSBcIm5hbWVcIiBieSBkZWZhdWx0LlxuXG4gICAgICAgICAgICB2YXIgdGl0bGUgPSB0aGlzLl9nZXRBcnRpY2xlVGl0bGUoKTtcbiAgICAgICAgICAgIHZhciBuYW1lTWF0Y2hlcyA9IHRoaXMuX3RleHRTaW1pbGFyaXR5KHBhcnNlZC5uYW1lLCB0aXRsZSkgPiAwLjc1O1xuICAgICAgICAgICAgdmFyIGhlYWRsaW5lTWF0Y2hlcyA9XG4gICAgICAgICAgICAgIHRoaXMuX3RleHRTaW1pbGFyaXR5KHBhcnNlZC5oZWFkbGluZSwgdGl0bGUpID4gMC43NTtcblxuICAgICAgICAgICAgaWYgKGhlYWRsaW5lTWF0Y2hlcyAmJiAhbmFtZU1hdGNoZXMpIHtcbiAgICAgICAgICAgICAgbWV0YWRhdGEudGl0bGUgPSBwYXJzZWQuaGVhZGxpbmU7XG4gICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICBtZXRhZGF0YS50aXRsZSA9IHBhcnNlZC5uYW1lO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSBpZiAodHlwZW9mIHBhcnNlZC5uYW1lID09PSBcInN0cmluZ1wiKSB7XG4gICAgICAgICAgICBtZXRhZGF0YS50aXRsZSA9IHBhcnNlZC5uYW1lLnRyaW0oKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKHR5cGVvZiBwYXJzZWQuaGVhZGxpbmUgPT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgICAgIG1ldGFkYXRhLnRpdGxlID0gcGFyc2VkLmhlYWRsaW5lLnRyaW0oKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKHBhcnNlZC5hdXRob3IpIHtcbiAgICAgICAgICAgIGlmICh0eXBlb2YgcGFyc2VkLmF1dGhvci5uYW1lID09PSBcInN0cmluZ1wiKSB7XG4gICAgICAgICAgICAgIG1ldGFkYXRhLmJ5bGluZSA9IHBhcnNlZC5hdXRob3IubmFtZS50cmltKCk7XG4gICAgICAgICAgICB9IGVsc2UgaWYgKFxuICAgICAgICAgICAgICBBcnJheS5pc0FycmF5KHBhcnNlZC5hdXRob3IpICYmXG4gICAgICAgICAgICAgIHBhcnNlZC5hdXRob3JbMF0gJiZcbiAgICAgICAgICAgICAgdHlwZW9mIHBhcnNlZC5hdXRob3JbMF0ubmFtZSA9PT0gXCJzdHJpbmdcIlxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgIG1ldGFkYXRhLmJ5bGluZSA9IHBhcnNlZC5hdXRob3JcbiAgICAgICAgICAgICAgICAuZmlsdGVyKGZ1bmN0aW9uIChhdXRob3IpIHtcbiAgICAgICAgICAgICAgICAgIHJldHVybiBhdXRob3IgJiYgdHlwZW9mIGF1dGhvci5uYW1lID09PSBcInN0cmluZ1wiO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLm1hcChmdW5jdGlvbiAoYXV0aG9yKSB7XG4gICAgICAgICAgICAgICAgICByZXR1cm4gYXV0aG9yLm5hbWUudHJpbSgpO1xuICAgICAgICAgICAgICAgIH0pXG4gICAgICAgICAgICAgICAgLmpvaW4oXCIsIFwiKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKHR5cGVvZiBwYXJzZWQuZGVzY3JpcHRpb24gPT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgICAgIG1ldGFkYXRhLmV4Y2VycHQgPSBwYXJzZWQuZGVzY3JpcHRpb24udHJpbSgpO1xuICAgICAgICAgIH1cbiAgICAgICAgICBpZiAocGFyc2VkLnB1Ymxpc2hlciAmJiB0eXBlb2YgcGFyc2VkLnB1Ymxpc2hlci5uYW1lID09PSBcInN0cmluZ1wiKSB7XG4gICAgICAgICAgICBtZXRhZGF0YS5zaXRlTmFtZSA9IHBhcnNlZC5wdWJsaXNoZXIubmFtZS50cmltKCk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmICh0eXBlb2YgcGFyc2VkLmRhdGVQdWJsaXNoZWQgPT09IFwic3RyaW5nXCIpIHtcbiAgICAgICAgICAgIG1ldGFkYXRhLmRhdGVQdWJsaXNoZWQgPSBwYXJzZWQuZGF0ZVB1Ymxpc2hlZC50cmltKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgICAgICB0aGlzLmxvZyhlcnIubWVzc2FnZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcbiAgICByZXR1cm4gbWV0YWRhdGEgPyBtZXRhZGF0YSA6IHt9O1xuICB9LFxuXG4gIC8qKlxuICAgKiBBdHRlbXB0cyB0byBnZXQgZXhjZXJwdCBhbmQgYnlsaW5lIG1ldGFkYXRhIGZvciB0aGUgYXJ0aWNsZS5cbiAgICpcbiAgICogQHBhcmFtIHtPYmplY3R9IGpzb25sZCDigJQgb2JqZWN0IGNvbnRhaW5pbmcgYW55IG1ldGFkYXRhIHRoYXRcbiAgICogY291bGQgYmUgZXh0cmFjdGVkIGZyb20gSlNPTi1MRCBvYmplY3QuXG4gICAqXG4gICAqIEByZXR1cm4gT2JqZWN0IHdpdGggb3B0aW9uYWwgXCJleGNlcnB0XCIgYW5kIFwiYnlsaW5lXCIgcHJvcGVydGllc1xuICAgKi9cbiAgX2dldEFydGljbGVNZXRhZGF0YShqc29ubGQpIHtcbiAgICB2YXIgbWV0YWRhdGEgPSB7fTtcbiAgICB2YXIgdmFsdWVzID0ge307XG4gICAgdmFyIG1ldGFFbGVtZW50cyA9IHRoaXMuX2RvYy5nZXRFbGVtZW50c0J5VGFnTmFtZShcIm1ldGFcIik7XG5cbiAgICAvLyBwcm9wZXJ0eSBpcyBhIHNwYWNlLXNlcGFyYXRlZCBsaXN0IG9mIHZhbHVlc1xuICAgIHZhciBwcm9wZXJ0eVBhdHRlcm4gPVxuICAgICAgL1xccyooYXJ0aWNsZXxkY3xkY3Rlcm18b2d8dHdpdHRlcilcXHMqOlxccyooYXV0aG9yfGNyZWF0b3J8ZGVzY3JpcHRpb258cHVibGlzaGVkX3RpbWV8dGl0bGV8c2l0ZV9uYW1lKVxccyovZ2k7XG5cbiAgICAvLyBuYW1lIGlzIGEgc2luZ2xlIHZhbHVlXG4gICAgdmFyIG5hbWVQYXR0ZXJuID1cbiAgICAgIC9eXFxzKig/OihkY3xkY3Rlcm18b2d8dHdpdHRlcnxwYXJzZWx5fHdlaWJvOihhcnRpY2xlfHdlYnBhZ2UpKVxccypbLVxcLjpdXFxzKik/KGF1dGhvcnxjcmVhdG9yfHB1Yi1kYXRlfGRlc2NyaXB0aW9ufHRpdGxlfHNpdGVfbmFtZSlcXHMqJC9pO1xuXG4gICAgLy8gRmluZCBkZXNjcmlwdGlvbiB0YWdzLlxuICAgIHRoaXMuX2ZvckVhY2hOb2RlKG1ldGFFbGVtZW50cywgZnVuY3Rpb24gKGVsZW1lbnQpIHtcbiAgICAgIHZhciBlbGVtZW50TmFtZSA9IGVsZW1lbnQuZ2V0QXR0cmlidXRlKFwibmFtZVwiKTtcbiAgICAgIHZhciBlbGVtZW50UHJvcGVydHkgPSBlbGVtZW50LmdldEF0dHJpYnV0ZShcInByb3BlcnR5XCIpO1xuICAgICAgdmFyIGNvbnRlbnQgPSBlbGVtZW50LmdldEF0dHJpYnV0ZShcImNvbnRlbnRcIik7XG4gICAgICBpZiAoIWNvbnRlbnQpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgdmFyIG1hdGNoZXMgPSBudWxsO1xuICAgICAgdmFyIG5hbWUgPSBudWxsO1xuXG4gICAgICBpZiAoZWxlbWVudFByb3BlcnR5KSB7XG4gICAgICAgIG1hdGNoZXMgPSBlbGVtZW50UHJvcGVydHkubWF0Y2gocHJvcGVydHlQYXR0ZXJuKTtcbiAgICAgICAgaWYgKG1hdGNoZXMpIHtcbiAgICAgICAgICAvLyBDb252ZXJ0IHRvIGxvd2VyY2FzZSwgYW5kIHJlbW92ZSBhbnkgd2hpdGVzcGFjZVxuICAgICAgICAgIC8vIHNvIHdlIGNhbiBtYXRjaCBiZWxvdy5cbiAgICAgICAgICBuYW1lID0gbWF0Y2hlc1swXS50b0xvd2VyQ2FzZSgpLnJlcGxhY2UoL1xccy9nLCBcIlwiKTtcbiAgICAgICAgICAvLyBtdWx0aXBsZSBhdXRob3JzXG4gICAgICAgICAgdmFsdWVzW25hbWVdID0gY29udGVudC50cmltKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICghbWF0Y2hlcyAmJiBlbGVtZW50TmFtZSAmJiBuYW1lUGF0dGVybi50ZXN0KGVsZW1lbnROYW1lKSkge1xuICAgICAgICBuYW1lID0gZWxlbWVudE5hbWU7XG4gICAgICAgIGlmIChjb250ZW50KSB7XG4gICAgICAgICAgLy8gQ29udmVydCB0byBsb3dlcmNhc2UsIHJlbW92ZSBhbnkgd2hpdGVzcGFjZSwgYW5kIGNvbnZlcnQgZG90c1xuICAgICAgICAgIC8vIHRvIGNvbG9ucyBzbyB3ZSBjYW4gbWF0Y2ggYmVsb3cuXG4gICAgICAgICAgbmFtZSA9IG5hbWUudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9cXHMvZywgXCJcIikucmVwbGFjZSgvXFwuL2csIFwiOlwiKTtcbiAgICAgICAgICB2YWx1ZXNbbmFtZV0gPSBjb250ZW50LnRyaW0oKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gZ2V0IHRpdGxlXG4gICAgbWV0YWRhdGEudGl0bGUgPVxuICAgICAganNvbmxkLnRpdGxlIHx8XG4gICAgICB2YWx1ZXNbXCJkYzp0aXRsZVwiXSB8fFxuICAgICAgdmFsdWVzW1wiZGN0ZXJtOnRpdGxlXCJdIHx8XG4gICAgICB2YWx1ZXNbXCJvZzp0aXRsZVwiXSB8fFxuICAgICAgdmFsdWVzW1wid2VpYm86YXJ0aWNsZTp0aXRsZVwiXSB8fFxuICAgICAgdmFsdWVzW1wid2VpYm86d2VicGFnZTp0aXRsZVwiXSB8fFxuICAgICAgdmFsdWVzLnRpdGxlIHx8XG4gICAgICB2YWx1ZXNbXCJ0d2l0dGVyOnRpdGxlXCJdIHx8XG4gICAgICB2YWx1ZXNbXCJwYXJzZWx5LXRpdGxlXCJdO1xuXG4gICAgaWYgKCFtZXRhZGF0YS50aXRsZSkge1xuICAgICAgbWV0YWRhdGEudGl0bGUgPSB0aGlzLl9nZXRBcnRpY2xlVGl0bGUoKTtcbiAgICB9XG5cbiAgICBjb25zdCBhcnRpY2xlQXV0aG9yID1cbiAgICAgIHR5cGVvZiB2YWx1ZXNbXCJhcnRpY2xlOmF1dGhvclwiXSA9PT0gXCJzdHJpbmdcIiAmJlxuICAgICAgIXRoaXMuX2lzVXJsKHZhbHVlc1tcImFydGljbGU6YXV0aG9yXCJdKVxuICAgICAgICA/IHZhbHVlc1tcImFydGljbGU6YXV0aG9yXCJdXG4gICAgICAgIDogdW5kZWZpbmVkO1xuXG4gICAgLy8gZ2V0IGF1dGhvclxuICAgIG1ldGFkYXRhLmJ5bGluZSA9XG4gICAgICBqc29ubGQuYnlsaW5lIHx8XG4gICAgICB2YWx1ZXNbXCJkYzpjcmVhdG9yXCJdIHx8XG4gICAgICB2YWx1ZXNbXCJkY3Rlcm06Y3JlYXRvclwiXSB8fFxuICAgICAgdmFsdWVzLmF1dGhvciB8fFxuICAgICAgdmFsdWVzW1wicGFyc2VseS1hdXRob3JcIl0gfHxcbiAgICAgIGFydGljbGVBdXRob3I7XG5cbiAgICAvLyBnZXQgZGVzY3JpcHRpb25cbiAgICBtZXRhZGF0YS5leGNlcnB0ID1cbiAgICAgIGpzb25sZC5leGNlcnB0IHx8XG4gICAgICB2YWx1ZXNbXCJkYzpkZXNjcmlwdGlvblwiXSB8fFxuICAgICAgdmFsdWVzW1wiZGN0ZXJtOmRlc2NyaXB0aW9uXCJdIHx8XG4gICAgICB2YWx1ZXNbXCJvZzpkZXNjcmlwdGlvblwiXSB8fFxuICAgICAgdmFsdWVzW1wid2VpYm86YXJ0aWNsZTpkZXNjcmlwdGlvblwiXSB8fFxuICAgICAgdmFsdWVzW1wid2VpYm86d2VicGFnZTpkZXNjcmlwdGlvblwiXSB8fFxuICAgICAgdmFsdWVzLmRlc2NyaXB0aW9uIHx8XG4gICAgICB2YWx1ZXNbXCJ0d2l0dGVyOmRlc2NyaXB0aW9uXCJdO1xuXG4gICAgLy8gZ2V0IHNpdGUgbmFtZVxuICAgIG1ldGFkYXRhLnNpdGVOYW1lID0ganNvbmxkLnNpdGVOYW1lIHx8IHZhbHVlc1tcIm9nOnNpdGVfbmFtZVwiXTtcblxuICAgIC8vIGdldCBhcnRpY2xlIHB1Ymxpc2hlZCB0aW1lXG4gICAgbWV0YWRhdGEucHVibGlzaGVkVGltZSA9XG4gICAgICBqc29ubGQuZGF0ZVB1Ymxpc2hlZCB8fFxuICAgICAgdmFsdWVzW1wiYXJ0aWNsZTpwdWJsaXNoZWRfdGltZVwiXSB8fFxuICAgICAgdmFsdWVzW1wicGFyc2VseS1wdWItZGF0ZVwiXSB8fFxuICAgICAgbnVsbDtcblxuICAgIC8vIGluIG1hbnkgc2l0ZXMgdGhlIG1ldGEgdmFsdWUgaXMgZXNjYXBlZCB3aXRoIEhUTUwgZW50aXRpZXMsXG4gICAgLy8gc28gaGVyZSB3ZSBuZWVkIHRvIHVuZXNjYXBlIGl0XG4gICAgbWV0YWRhdGEudGl0bGUgPSB0aGlzLl91bmVzY2FwZUh0bWxFbnRpdGllcyhtZXRhZGF0YS50aXRsZSk7XG4gICAgbWV0YWRhdGEuYnlsaW5lID0gdGhpcy5fdW5lc2NhcGVIdG1sRW50aXRpZXMobWV0YWRhdGEuYnlsaW5lKTtcbiAgICBtZXRhZGF0YS5leGNlcnB0ID0gdGhpcy5fdW5lc2NhcGVIdG1sRW50aXRpZXMobWV0YWRhdGEuZXhjZXJwdCk7XG4gICAgbWV0YWRhdGEuc2l0ZU5hbWUgPSB0aGlzLl91bmVzY2FwZUh0bWxFbnRpdGllcyhtZXRhZGF0YS5zaXRlTmFtZSk7XG4gICAgbWV0YWRhdGEucHVibGlzaGVkVGltZSA9IHRoaXMuX3VuZXNjYXBlSHRtbEVudGl0aWVzKG1ldGFkYXRhLnB1Ymxpc2hlZFRpbWUpO1xuXG4gICAgcmV0dXJuIG1ldGFkYXRhO1xuICB9LFxuXG4gIC8qKlxuICAgKiBDaGVjayBpZiBub2RlIGlzIGltYWdlLCBvciBpZiBub2RlIGNvbnRhaW5zIGV4YWN0bHkgb25seSBvbmUgaW1hZ2VcbiAgICogd2hldGhlciBhcyBhIGRpcmVjdCBjaGlsZCBvciBhcyBpdHMgZGVzY2VuZGFudHMuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqKi9cbiAgX2lzU2luZ2xlSW1hZ2Uobm9kZSkge1xuICAgIHdoaWxlIChub2RlKSB7XG4gICAgICBpZiAobm9kZS50YWdOYW1lID09PSBcIklNR1wiKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgICAgaWYgKG5vZGUuY2hpbGRyZW4ubGVuZ3RoICE9PSAxIHx8IG5vZGUudGV4dENvbnRlbnQudHJpbSgpICE9PSBcIlwiKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIG5vZGUgPSBub2RlLmNoaWxkcmVuWzBdO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH0sXG5cbiAgLyoqXG4gICAqIEZpbmQgYWxsIDxub3NjcmlwdD4gdGhhdCBhcmUgbG9jYXRlZCBhZnRlciA8aW1nPiBub2RlcywgYW5kIHdoaWNoIGNvbnRhaW4gb25seSBvbmVcbiAgICogPGltZz4gZWxlbWVudC4gUmVwbGFjZSB0aGUgZmlyc3QgaW1hZ2Ugd2l0aCB0aGUgaW1hZ2UgZnJvbSBpbnNpZGUgdGhlIDxub3NjcmlwdD4gdGFnLFxuICAgKiBhbmQgcmVtb3ZlIHRoZSA8bm9zY3JpcHQ+IHRhZy4gVGhpcyBpbXByb3ZlcyB0aGUgcXVhbGl0eSBvZiB0aGUgaW1hZ2VzIHdlIHVzZSBvblxuICAgKiBzb21lIHNpdGVzIChlLmcuIE1lZGl1bSkuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqKi9cbiAgX3Vud3JhcE5vc2NyaXB0SW1hZ2VzKGRvYykge1xuICAgIC8vIEZpbmQgaW1nIHdpdGhvdXQgc291cmNlIG9yIGF0dHJpYnV0ZXMgdGhhdCBtaWdodCBjb250YWlucyBpbWFnZSwgYW5kIHJlbW92ZSBpdC5cbiAgICAvLyBUaGlzIGlzIGRvbmUgdG8gcHJldmVudCBhIHBsYWNlaG9sZGVyIGltZyBpcyByZXBsYWNlZCBieSBpbWcgZnJvbSBub3NjcmlwdCBpbiBuZXh0IHN0ZXAuXG4gICAgdmFyIGltZ3MgPSBBcnJheS5mcm9tKGRvYy5nZXRFbGVtZW50c0J5VGFnTmFtZShcImltZ1wiKSk7XG4gICAgdGhpcy5fZm9yRWFjaE5vZGUoaW1ncywgZnVuY3Rpb24gKGltZykge1xuICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBpbWcuYXR0cmlidXRlcy5sZW5ndGg7IGkrKykge1xuICAgICAgICB2YXIgYXR0ciA9IGltZy5hdHRyaWJ1dGVzW2ldO1xuICAgICAgICBzd2l0Y2ggKGF0dHIubmFtZSkge1xuICAgICAgICAgIGNhc2UgXCJzcmNcIjpcbiAgICAgICAgICBjYXNlIFwic3Jjc2V0XCI6XG4gICAgICAgICAgY2FzZSBcImRhdGEtc3JjXCI6XG4gICAgICAgICAgY2FzZSBcImRhdGEtc3Jjc2V0XCI6XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoL1xcLihqcGd8anBlZ3xwbmd8d2VicCkvaS50ZXN0KGF0dHIudmFsdWUpKSB7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGltZy5yZW1vdmUoKTtcbiAgICB9KTtcblxuICAgIC8vIE5leHQgZmluZCBub3NjcmlwdCBhbmQgdHJ5IHRvIGV4dHJhY3QgaXRzIGltYWdlXG4gICAgdmFyIG5vc2NyaXB0cyA9IEFycmF5LmZyb20oZG9jLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwibm9zY3JpcHRcIikpO1xuICAgIHRoaXMuX2ZvckVhY2hOb2RlKG5vc2NyaXB0cywgZnVuY3Rpb24gKG5vc2NyaXB0KSB7XG4gICAgICAvLyBQYXJzZSBjb250ZW50IG9mIG5vc2NyaXB0IGFuZCBtYWtlIHN1cmUgaXQgb25seSBjb250YWlucyBpbWFnZVxuICAgICAgaWYgKCF0aGlzLl9pc1NpbmdsZUltYWdlKG5vc2NyaXB0KSkge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICB2YXIgdG1wID0gZG9jLmNyZWF0ZUVsZW1lbnQoXCJkaXZcIik7XG4gICAgICAvLyBXZSdyZSBydW5uaW5nIGluIHRoZSBkb2N1bWVudCBjb250ZXh0LCBhbmQgdXNpbmcgdW5tb2RpZmllZFxuICAgICAgLy8gZG9jdW1lbnQgY29udGVudHMsIHNvIGRvaW5nIHRoaXMgc2hvdWxkIGJlIHNhZmUuXG4gICAgICAvLyAoQWxzbyB3ZSBoZWF2aWx5IGRpc2NvdXJhZ2UgcGVvcGxlIGZyb20gYWxsb3dpbmcgc2NyaXB0IHRvXG4gICAgICAvLyBydW4gYXQgYWxsIGluIHRoaXMgZG9jdW1lbnQuLi4pXG4gICAgICAvLyBlc2xpbnQtZGlzYWJsZS1uZXh0LWxpbmUgbm8tdW5zYW5pdGl6ZWQvcHJvcGVydHlcbiAgICAgIHRtcC5pbm5lckhUTUwgPSBub3NjcmlwdC5pbm5lckhUTUw7XG5cbiAgICAgIC8vIElmIG5vc2NyaXB0IGhhcyBwcmV2aW91cyBzaWJsaW5nIGFuZCBpdCBvbmx5IGNvbnRhaW5zIGltYWdlLFxuICAgICAgLy8gcmVwbGFjZSBpdCB3aXRoIG5vc2NyaXB0IGNvbnRlbnQuIEhvd2V2ZXIgd2UgYWxzbyBrZWVwIG9sZFxuICAgICAgLy8gYXR0cmlidXRlcyB0aGF0IG1pZ2h0IGNvbnRhaW5zIGltYWdlLlxuICAgICAgdmFyIHByZXZFbGVtZW50ID0gbm9zY3JpcHQucHJldmlvdXNFbGVtZW50U2libGluZztcbiAgICAgIGlmIChwcmV2RWxlbWVudCAmJiB0aGlzLl9pc1NpbmdsZUltYWdlKHByZXZFbGVtZW50KSkge1xuICAgICAgICB2YXIgcHJldkltZyA9IHByZXZFbGVtZW50O1xuICAgICAgICBpZiAocHJldkltZy50YWdOYW1lICE9PSBcIklNR1wiKSB7XG4gICAgICAgICAgcHJldkltZyA9IHByZXZFbGVtZW50LmdldEVsZW1lbnRzQnlUYWdOYW1lKFwiaW1nXCIpWzBdO1xuICAgICAgICB9XG5cbiAgICAgICAgdmFyIG5ld0ltZyA9IHRtcC5nZXRFbGVtZW50c0J5VGFnTmFtZShcImltZ1wiKVswXTtcbiAgICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBwcmV2SW1nLmF0dHJpYnV0ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICB2YXIgYXR0ciA9IHByZXZJbWcuYXR0cmlidXRlc1tpXTtcbiAgICAgICAgICBpZiAoYXR0ci52YWx1ZSA9PT0gXCJcIikge1xuICAgICAgICAgICAgY29udGludWU7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgYXR0ci5uYW1lID09PSBcInNyY1wiIHx8XG4gICAgICAgICAgICBhdHRyLm5hbWUgPT09IFwic3Jjc2V0XCIgfHxcbiAgICAgICAgICAgIC9cXC4oanBnfGpwZWd8cG5nfHdlYnApL2kudGVzdChhdHRyLnZhbHVlKVxuICAgICAgICAgICkge1xuICAgICAgICAgICAgaWYgKG5ld0ltZy5nZXRBdHRyaWJ1dGUoYXR0ci5uYW1lKSA9PT0gYXR0ci52YWx1ZSkge1xuICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgdmFyIGF0dHJOYW1lID0gYXR0ci5uYW1lO1xuICAgICAgICAgICAgaWYgKG5ld0ltZy5oYXNBdHRyaWJ1dGUoYXR0ck5hbWUpKSB7XG4gICAgICAgICAgICAgIGF0dHJOYW1lID0gXCJkYXRhLW9sZC1cIiArIGF0dHJOYW1lO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBuZXdJbWcuc2V0QXR0cmlidXRlKGF0dHJOYW1lLCBhdHRyLnZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICBub3NjcmlwdC5wYXJlbnROb2RlLnJlcGxhY2VDaGlsZCh0bXAuZmlyc3RFbGVtZW50Q2hpbGQsIHByZXZFbGVtZW50KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfSxcblxuICAvKipcbiAgICogUmVtb3ZlcyBzY3JpcHQgdGFncyBmcm9tIHRoZSBkb2N1bWVudC5cbiAgICpcbiAgICogQHBhcmFtIEVsZW1lbnRcbiAgICoqL1xuICBfcmVtb3ZlU2NyaXB0cyhkb2MpIHtcbiAgICB0aGlzLl9yZW1vdmVOb2Rlcyh0aGlzLl9nZXRBbGxOb2Rlc1dpdGhUYWcoZG9jLCBbXCJzY3JpcHRcIiwgXCJub3NjcmlwdFwiXSkpO1xuICB9LFxuXG4gIC8qKlxuICAgKiBDaGVjayBpZiB0aGlzIG5vZGUgaGFzIG9ubHkgd2hpdGVzcGFjZSBhbmQgYSBzaW5nbGUgZWxlbWVudCB3aXRoIGdpdmVuIHRhZ1xuICAgKiBSZXR1cm5zIGZhbHNlIGlmIHRoZSBESVYgbm9kZSBjb250YWlucyBub24tZW1wdHkgdGV4dCBub2Rlc1xuICAgKiBvciBpZiBpdCBjb250YWlucyBubyBlbGVtZW50IHdpdGggZ2l2ZW4gdGFnIG9yIG1vcmUgdGhhbiAxIGVsZW1lbnQuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEBwYXJhbSBzdHJpbmcgdGFnIG9mIGNoaWxkIGVsZW1lbnRcbiAgICoqL1xuICBfaGFzU2luZ2xlVGFnSW5zaWRlRWxlbWVudChlbGVtZW50LCB0YWcpIHtcbiAgICAvLyBUaGVyZSBzaG91bGQgYmUgZXhhY3RseSAxIGVsZW1lbnQgY2hpbGQgd2l0aCBnaXZlbiB0YWdcbiAgICBpZiAoZWxlbWVudC5jaGlsZHJlbi5sZW5ndGggIT0gMSB8fCBlbGVtZW50LmNoaWxkcmVuWzBdLnRhZ05hbWUgIT09IHRhZykge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIC8vIEFuZCB0aGVyZSBzaG91bGQgYmUgbm8gdGV4dCBub2RlcyB3aXRoIHJlYWwgY29udGVudFxuICAgIHJldHVybiAhdGhpcy5fc29tZU5vZGUoZWxlbWVudC5jaGlsZE5vZGVzLCBmdW5jdGlvbiAobm9kZSkge1xuICAgICAgcmV0dXJuIChcbiAgICAgICAgbm9kZS5ub2RlVHlwZSA9PT0gdGhpcy5URVhUX05PREUgJiZcbiAgICAgICAgdGhpcy5SRUdFWFBTLmhhc0NvbnRlbnQudGVzdChub2RlLnRleHRDb250ZW50KVxuICAgICAgKTtcbiAgICB9KTtcbiAgfSxcblxuICBfaXNFbGVtZW50V2l0aG91dENvbnRlbnQobm9kZSkge1xuICAgIHJldHVybiAoXG4gICAgICBub2RlLm5vZGVUeXBlID09PSB0aGlzLkVMRU1FTlRfTk9ERSAmJlxuICAgICAgIW5vZGUudGV4dENvbnRlbnQudHJpbSgpLmxlbmd0aCAmJlxuICAgICAgKCFub2RlLmNoaWxkcmVuLmxlbmd0aCB8fFxuICAgICAgICBub2RlLmNoaWxkcmVuLmxlbmd0aCA9PVxuICAgICAgICAgIG5vZGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJiclwiKS5sZW5ndGggK1xuICAgICAgICAgICAgbm9kZS5nZXRFbGVtZW50c0J5VGFnTmFtZShcImhyXCIpLmxlbmd0aClcbiAgICApO1xuICB9LFxuXG4gIC8qKlxuICAgKiBEZXRlcm1pbmUgd2hldGhlciBlbGVtZW50IGhhcyBhbnkgY2hpbGRyZW4gYmxvY2sgbGV2ZWwgZWxlbWVudHMuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqL1xuICBfaGFzQ2hpbGRCbG9ja0VsZW1lbnQoZWxlbWVudCkge1xuICAgIHJldHVybiB0aGlzLl9zb21lTm9kZShlbGVtZW50LmNoaWxkTm9kZXMsIGZ1bmN0aW9uIChub2RlKSB7XG4gICAgICByZXR1cm4gKFxuICAgICAgICB0aGlzLkRJVl9UT19QX0VMRU1TLmhhcyhub2RlLnRhZ05hbWUpIHx8XG4gICAgICAgIHRoaXMuX2hhc0NoaWxkQmxvY2tFbGVtZW50KG5vZGUpXG4gICAgICApO1xuICAgIH0pO1xuICB9LFxuXG4gIC8qKipcbiAgICogRGV0ZXJtaW5lIGlmIGEgbm9kZSBxdWFsaWZpZXMgYXMgcGhyYXNpbmcgY29udGVudC5cbiAgICogaHR0cHM6Ly9kZXZlbG9wZXIubW96aWxsYS5vcmcvZW4tVVMvZG9jcy9XZWIvR3VpZGUvSFRNTC9Db250ZW50X2NhdGVnb3JpZXMjUGhyYXNpbmdfY29udGVudFxuICAgKiovXG4gIF9pc1BocmFzaW5nQ29udGVudChub2RlKSB7XG4gICAgcmV0dXJuIChcbiAgICAgIG5vZGUubm9kZVR5cGUgPT09IHRoaXMuVEVYVF9OT0RFIHx8XG4gICAgICB0aGlzLlBIUkFTSU5HX0VMRU1TLmluY2x1ZGVzKG5vZGUudGFnTmFtZSkgfHxcbiAgICAgICgobm9kZS50YWdOYW1lID09PSBcIkFcIiB8fFxuICAgICAgICBub2RlLnRhZ05hbWUgPT09IFwiREVMXCIgfHxcbiAgICAgICAgbm9kZS50YWdOYW1lID09PSBcIklOU1wiKSAmJlxuICAgICAgICB0aGlzLl9ldmVyeU5vZGUobm9kZS5jaGlsZE5vZGVzLCB0aGlzLl9pc1BocmFzaW5nQ29udGVudCkpXG4gICAgKTtcbiAgfSxcblxuICBfaXNXaGl0ZXNwYWNlKG5vZGUpIHtcbiAgICByZXR1cm4gKFxuICAgICAgKG5vZGUubm9kZVR5cGUgPT09IHRoaXMuVEVYVF9OT0RFICYmXG4gICAgICAgIG5vZGUudGV4dENvbnRlbnQudHJpbSgpLmxlbmd0aCA9PT0gMCkgfHxcbiAgICAgIChub2RlLm5vZGVUeXBlID09PSB0aGlzLkVMRU1FTlRfTk9ERSAmJiBub2RlLnRhZ05hbWUgPT09IFwiQlJcIilcbiAgICApO1xuICB9LFxuXG4gIC8qKlxuICAgKiBHZXQgdGhlIGlubmVyIHRleHQgb2YgYSBub2RlIC0gY3Jvc3MgYnJvd3NlciBjb21wYXRpYmx5LlxuICAgKiBUaGlzIGFsc28gc3RyaXBzIG91dCBhbnkgZXhjZXNzIHdoaXRlc3BhY2UgdG8gYmUgZm91bmQuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEBwYXJhbSBCb29sZWFuIG5vcm1hbGl6ZVNwYWNlcyAoZGVmYXVsdDogdHJ1ZSlcbiAgICogQHJldHVybiBzdHJpbmdcbiAgICoqL1xuICBfZ2V0SW5uZXJUZXh0KGUsIG5vcm1hbGl6ZVNwYWNlcykge1xuICAgIG5vcm1hbGl6ZVNwYWNlcyA9XG4gICAgICB0eXBlb2Ygbm9ybWFsaXplU3BhY2VzID09PSBcInVuZGVmaW5lZFwiID8gdHJ1ZSA6IG5vcm1hbGl6ZVNwYWNlcztcbiAgICB2YXIgdGV4dENvbnRlbnQgPSBlLnRleHRDb250ZW50LnRyaW0oKTtcblxuICAgIGlmIChub3JtYWxpemVTcGFjZXMpIHtcbiAgICAgIHJldHVybiB0ZXh0Q29udGVudC5yZXBsYWNlKHRoaXMuUkVHRVhQUy5ub3JtYWxpemUsIFwiIFwiKTtcbiAgICB9XG4gICAgcmV0dXJuIHRleHRDb250ZW50O1xuICB9LFxuXG4gIC8qKlxuICAgKiBHZXQgdGhlIG51bWJlciBvZiB0aW1lcyBhIHN0cmluZyBzIGFwcGVhcnMgaW4gdGhlIG5vZGUgZS5cbiAgICpcbiAgICogQHBhcmFtIEVsZW1lbnRcbiAgICogQHBhcmFtIHN0cmluZyAtIHdoYXQgdG8gc3BsaXQgb24uIERlZmF1bHQgaXMgXCIsXCJcbiAgICogQHJldHVybiBudW1iZXIgKGludGVnZXIpXG4gICAqKi9cbiAgX2dldENoYXJDb3VudChlLCBzKSB7XG4gICAgcyA9IHMgfHwgXCIsXCI7XG4gICAgcmV0dXJuIHRoaXMuX2dldElubmVyVGV4dChlKS5zcGxpdChzKS5sZW5ndGggLSAxO1xuICB9LFxuXG4gIC8qKlxuICAgKiBSZW1vdmUgdGhlIHN0eWxlIGF0dHJpYnV0ZSBvbiBldmVyeSBlIGFuZCB1bmRlci5cbiAgICogVE9ETzogVGVzdCBpZiBnZXRFbGVtZW50c0J5VGFnTmFtZSgqKSBpcyBmYXN0ZXIuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEByZXR1cm4gdm9pZFxuICAgKiovXG4gIF9jbGVhblN0eWxlcyhlKSB7XG4gICAgaWYgKCFlIHx8IGUudGFnTmFtZS50b0xvd2VyQ2FzZSgpID09PSBcInN2Z1wiKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gUmVtb3ZlIGBzdHlsZWAgYW5kIGRlcHJlY2F0ZWQgcHJlc2VudGF0aW9uYWwgYXR0cmlidXRlc1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgdGhpcy5QUkVTRU5UQVRJT05BTF9BVFRSSUJVVEVTLmxlbmd0aDsgaSsrKSB7XG4gICAgICBlLnJlbW92ZUF0dHJpYnV0ZSh0aGlzLlBSRVNFTlRBVElPTkFMX0FUVFJJQlVURVNbaV0pO1xuICAgIH1cblxuICAgIGlmICh0aGlzLkRFUFJFQ0FURURfU0laRV9BVFRSSUJVVEVfRUxFTVMuaW5jbHVkZXMoZS50YWdOYW1lKSkge1xuICAgICAgZS5yZW1vdmVBdHRyaWJ1dGUoXCJ3aWR0aFwiKTtcbiAgICAgIGUucmVtb3ZlQXR0cmlidXRlKFwiaGVpZ2h0XCIpO1xuICAgIH1cblxuICAgIHZhciBjdXIgPSBlLmZpcnN0RWxlbWVudENoaWxkO1xuICAgIHdoaWxlIChjdXIgIT09IG51bGwpIHtcbiAgICAgIHRoaXMuX2NsZWFuU3R5bGVzKGN1cik7XG4gICAgICBjdXIgPSBjdXIubmV4dEVsZW1lbnRTaWJsaW5nO1xuICAgIH1cbiAgfSxcblxuICAvKipcbiAgICogR2V0IHRoZSBkZW5zaXR5IG9mIGxpbmtzIGFzIGEgcGVyY2VudGFnZSBvZiB0aGUgY29udGVudFxuICAgKiBUaGlzIGlzIHRoZSBhbW91bnQgb2YgdGV4dCB0aGF0IGlzIGluc2lkZSBhIGxpbmsgZGl2aWRlZCBieSB0aGUgdG90YWwgdGV4dCBpbiB0aGUgbm9kZS5cbiAgICpcbiAgICogQHBhcmFtIEVsZW1lbnRcbiAgICogQHJldHVybiBudW1iZXIgKGZsb2F0KVxuICAgKiovXG4gIF9nZXRMaW5rRGVuc2l0eShlbGVtZW50KSB7XG4gICAgdmFyIHRleHRMZW5ndGggPSB0aGlzLl9nZXRJbm5lclRleHQoZWxlbWVudCkubGVuZ3RoO1xuICAgIGlmICh0ZXh0TGVuZ3RoID09PSAwKSB7XG4gICAgICByZXR1cm4gMDtcbiAgICB9XG5cbiAgICB2YXIgbGlua0xlbmd0aCA9IDA7XG5cbiAgICAvLyBYWFggaW1wbGVtZW50IF9yZWR1Y2VOb2RlTGlzdD9cbiAgICB0aGlzLl9mb3JFYWNoTm9kZShlbGVtZW50LmdldEVsZW1lbnRzQnlUYWdOYW1lKFwiYVwiKSwgZnVuY3Rpb24gKGxpbmtOb2RlKSB7XG4gICAgICB2YXIgaHJlZiA9IGxpbmtOb2RlLmdldEF0dHJpYnV0ZShcImhyZWZcIik7XG4gICAgICB2YXIgY29lZmZpY2llbnQgPSBocmVmICYmIHRoaXMuUkVHRVhQUy5oYXNoVXJsLnRlc3QoaHJlZikgPyAwLjMgOiAxO1xuICAgICAgbGlua0xlbmd0aCArPSB0aGlzLl9nZXRJbm5lclRleHQobGlua05vZGUpLmxlbmd0aCAqIGNvZWZmaWNpZW50O1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIGxpbmtMZW5ndGggLyB0ZXh0TGVuZ3RoO1xuICB9LFxuXG4gIC8qKlxuICAgKiBHZXQgYW4gZWxlbWVudHMgY2xhc3MvaWQgd2VpZ2h0LiBVc2VzIHJlZ3VsYXIgZXhwcmVzc2lvbnMgdG8gdGVsbCBpZiB0aGlzXG4gICAqIGVsZW1lbnQgbG9va3MgZ29vZCBvciBiYWQuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEByZXR1cm4gbnVtYmVyIChJbnRlZ2VyKVxuICAgKiovXG4gIF9nZXRDbGFzc1dlaWdodChlKSB7XG4gICAgaWYgKCF0aGlzLl9mbGFnSXNBY3RpdmUodGhpcy5GTEFHX1dFSUdIVF9DTEFTU0VTKSkge1xuICAgICAgcmV0dXJuIDA7XG4gICAgfVxuXG4gICAgdmFyIHdlaWdodCA9IDA7XG5cbiAgICAvLyBMb29rIGZvciBhIHNwZWNpYWwgY2xhc3NuYW1lXG4gICAgaWYgKHR5cGVvZiBlLmNsYXNzTmFtZSA9PT0gXCJzdHJpbmdcIiAmJiBlLmNsYXNzTmFtZSAhPT0gXCJcIikge1xuICAgICAgaWYgKHRoaXMuUkVHRVhQUy5uZWdhdGl2ZS50ZXN0KGUuY2xhc3NOYW1lKSkge1xuICAgICAgICB3ZWlnaHQgLT0gMjU7XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLlJFR0VYUFMucG9zaXRpdmUudGVzdChlLmNsYXNzTmFtZSkpIHtcbiAgICAgICAgd2VpZ2h0ICs9IDI1O1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIExvb2sgZm9yIGEgc3BlY2lhbCBJRFxuICAgIGlmICh0eXBlb2YgZS5pZCA9PT0gXCJzdHJpbmdcIiAmJiBlLmlkICE9PSBcIlwiKSB7XG4gICAgICBpZiAodGhpcy5SRUdFWFBTLm5lZ2F0aXZlLnRlc3QoZS5pZCkpIHtcbiAgICAgICAgd2VpZ2h0IC09IDI1O1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5SRUdFWFBTLnBvc2l0aXZlLnRlc3QoZS5pZCkpIHtcbiAgICAgICAgd2VpZ2h0ICs9IDI1O1xuICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiB3ZWlnaHQ7XG4gIH0sXG5cbiAgLyoqXG4gICAqIENsZWFuIGEgbm9kZSBvZiBhbGwgZWxlbWVudHMgb2YgdHlwZSBcInRhZ1wiLlxuICAgKiAoVW5sZXNzIGl0J3MgYSB5b3V0dWJlL3ZpbWVvIHZpZGVvLiBQZW9wbGUgbG92ZSBtb3ZpZXMuKVxuICAgKlxuICAgKiBAcGFyYW0gRWxlbWVudFxuICAgKiBAcGFyYW0gc3RyaW5nIHRhZyB0byBjbGVhblxuICAgKiBAcmV0dXJuIHZvaWRcbiAgICoqL1xuICBfY2xlYW4oZSwgdGFnKSB7XG4gICAgdmFyIGlzRW1iZWQgPSBbXCJvYmplY3RcIiwgXCJlbWJlZFwiLCBcImlmcmFtZVwiXS5pbmNsdWRlcyh0YWcpO1xuXG4gICAgdGhpcy5fcmVtb3ZlTm9kZXModGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGUsIFt0YWddKSwgZnVuY3Rpb24gKGVsZW1lbnQpIHtcbiAgICAgIC8vIEFsbG93IHlvdXR1YmUgYW5kIHZpbWVvIHZpZGVvcyB0aHJvdWdoIGFzIHBlb3BsZSB1c3VhbGx5IHdhbnQgdG8gc2VlIHRob3NlLlxuICAgICAgaWYgKGlzRW1iZWQpIHtcbiAgICAgICAgLy8gRmlyc3QsIGNoZWNrIHRoZSBlbGVtZW50cyBhdHRyaWJ1dGVzIHRvIHNlZSBpZiBhbnkgb2YgdGhlbSBjb250YWluIHlvdXR1YmUgb3IgdmltZW9cbiAgICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBlbGVtZW50LmF0dHJpYnV0ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICBpZiAodGhpcy5fYWxsb3dlZFZpZGVvUmVnZXgudGVzdChlbGVtZW50LmF0dHJpYnV0ZXNbaV0udmFsdWUpKSB7XG4gICAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gRm9yIGVtYmVkIHdpdGggPG9iamVjdD4gdGFnLCBjaGVjayBpbm5lciBIVE1MIGFzIHdlbGwuXG4gICAgICAgIGlmIChcbiAgICAgICAgICBlbGVtZW50LnRhZ05hbWUgPT09IFwib2JqZWN0XCIgJiZcbiAgICAgICAgICB0aGlzLl9hbGxvd2VkVmlkZW9SZWdleC50ZXN0KGVsZW1lbnQuaW5uZXJIVE1MKVxuICAgICAgICApIHtcbiAgICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSk7XG4gIH0sXG5cbiAgLyoqXG4gICAqIENoZWNrIGlmIGEgZ2l2ZW4gbm9kZSBoYXMgb25lIG9mIGl0cyBhbmNlc3RvciB0YWcgbmFtZSBtYXRjaGluZyB0aGVcbiAgICogcHJvdmlkZWQgb25lLlxuICAgKiBAcGFyYW0gIEhUTUxFbGVtZW50IG5vZGVcbiAgICogQHBhcmFtICBTdHJpbmcgICAgICB0YWdOYW1lXG4gICAqIEBwYXJhbSAgTnVtYmVyICAgICAgbWF4RGVwdGhcbiAgICogQHBhcmFtICBGdW5jdGlvbiAgICBmaWx0ZXJGbiBhIGZpbHRlciB0byBpbnZva2UgdG8gZGV0ZXJtaW5lIHdoZXRoZXIgdGhpcyBub2RlICdjb3VudHMnXG4gICAqIEByZXR1cm4gQm9vbGVhblxuICAgKi9cbiAgX2hhc0FuY2VzdG9yVGFnKG5vZGUsIHRhZ05hbWUsIG1heERlcHRoLCBmaWx0ZXJGbikge1xuICAgIG1heERlcHRoID0gbWF4RGVwdGggfHwgMztcbiAgICB0YWdOYW1lID0gdGFnTmFtZS50b1VwcGVyQ2FzZSgpO1xuICAgIHZhciBkZXB0aCA9IDA7XG4gICAgd2hpbGUgKG5vZGUucGFyZW50Tm9kZSkge1xuICAgICAgaWYgKG1heERlcHRoID4gMCAmJiBkZXB0aCA+IG1heERlcHRoKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cbiAgICAgIGlmIChcbiAgICAgICAgbm9kZS5wYXJlbnROb2RlLnRhZ05hbWUgPT09IHRhZ05hbWUgJiZcbiAgICAgICAgKCFmaWx0ZXJGbiB8fCBmaWx0ZXJGbihub2RlLnBhcmVudE5vZGUpKVxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgICAgbm9kZSA9IG5vZGUucGFyZW50Tm9kZTtcbiAgICAgIGRlcHRoKys7XG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbiAgfSxcblxuICAvKipcbiAgICogUmV0dXJuIGFuIG9iamVjdCBpbmRpY2F0aW5nIGhvdyBtYW55IHJvd3MgYW5kIGNvbHVtbnMgdGhpcyB0YWJsZSBoYXMuXG4gICAqL1xuICBfZ2V0Um93QW5kQ29sdW1uQ291bnQodGFibGUpIHtcbiAgICB2YXIgcm93cyA9IDA7XG4gICAgdmFyIGNvbHVtbnMgPSAwO1xuICAgIHZhciB0cnMgPSB0YWJsZS5nZXRFbGVtZW50c0J5VGFnTmFtZShcInRyXCIpO1xuICAgIGZvciAodmFyIGkgPSAwOyBpIDwgdHJzLmxlbmd0aDsgaSsrKSB7XG4gICAgICB2YXIgcm93c3BhbiA9IHRyc1tpXS5nZXRBdHRyaWJ1dGUoXCJyb3dzcGFuXCIpIHx8IDA7XG4gICAgICBpZiAocm93c3Bhbikge1xuICAgICAgICByb3dzcGFuID0gcGFyc2VJbnQocm93c3BhbiwgMTApO1xuICAgICAgfVxuICAgICAgcm93cyArPSByb3dzcGFuIHx8IDE7XG5cbiAgICAgIC8vIE5vdyBsb29rIGZvciBjb2x1bW4tcmVsYXRlZCBpbmZvXG4gICAgICB2YXIgY29sdW1uc0luVGhpc1JvdyA9IDA7XG4gICAgICB2YXIgY2VsbHMgPSB0cnNbaV0uZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJ0ZFwiKTtcbiAgICAgIGZvciAodmFyIGogPSAwOyBqIDwgY2VsbHMubGVuZ3RoOyBqKyspIHtcbiAgICAgICAgdmFyIGNvbHNwYW4gPSBjZWxsc1tqXS5nZXRBdHRyaWJ1dGUoXCJjb2xzcGFuXCIpIHx8IDA7XG4gICAgICAgIGlmIChjb2xzcGFuKSB7XG4gICAgICAgICAgY29sc3BhbiA9IHBhcnNlSW50KGNvbHNwYW4sIDEwKTtcbiAgICAgICAgfVxuICAgICAgICBjb2x1bW5zSW5UaGlzUm93ICs9IGNvbHNwYW4gfHwgMTtcbiAgICAgIH1cbiAgICAgIGNvbHVtbnMgPSBNYXRoLm1heChjb2x1bW5zLCBjb2x1bW5zSW5UaGlzUm93KTtcbiAgICB9XG4gICAgcmV0dXJuIHsgcm93cywgY29sdW1ucyB9O1xuICB9LFxuXG4gIC8qKlxuICAgKiBMb29rIGZvciAnZGF0YScgKGFzIG9wcG9zZWQgdG8gJ2xheW91dCcpIHRhYmxlcywgZm9yIHdoaWNoIHdlIHVzZVxuICAgKiBzaW1pbGFyIGNoZWNrcyBhc1xuICAgKiBodHRwczovL3NlYXJjaGZveC5vcmcvbW96aWxsYS1jZW50cmFsL3Jldi9mODJkNWM1NDlmMDQ2Y2I2NGNlNTYwMmJmZDg5NGI3YWU4MDdjOGY4L2FjY2Vzc2libGUvZ2VuZXJpYy9UYWJsZUFjY2Vzc2libGUuY3BwIzE5XG4gICAqL1xuICBfbWFya0RhdGFUYWJsZXMocm9vdCkge1xuICAgIHZhciB0YWJsZXMgPSByb290LmdldEVsZW1lbnRzQnlUYWdOYW1lKFwidGFibGVcIik7XG4gICAgZm9yICh2YXIgaSA9IDA7IGkgPCB0YWJsZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgIHZhciB0YWJsZSA9IHRhYmxlc1tpXTtcbiAgICAgIHZhciByb2xlID0gdGFibGUuZ2V0QXR0cmlidXRlKFwicm9sZVwiKTtcbiAgICAgIGlmIChyb2xlID09IFwicHJlc2VudGF0aW9uXCIpIHtcbiAgICAgICAgdGFibGUuX3JlYWRhYmlsaXR5RGF0YVRhYmxlID0gZmFsc2U7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgdmFyIGRhdGF0YWJsZSA9IHRhYmxlLmdldEF0dHJpYnV0ZShcImRhdGF0YWJsZVwiKTtcbiAgICAgIGlmIChkYXRhdGFibGUgPT0gXCIwXCIpIHtcbiAgICAgICAgdGFibGUuX3JlYWRhYmlsaXR5RGF0YVRhYmxlID0gZmFsc2U7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgdmFyIHN1bW1hcnkgPSB0YWJsZS5nZXRBdHRyaWJ1dGUoXCJzdW1tYXJ5XCIpO1xuICAgICAgaWYgKHN1bW1hcnkpIHtcbiAgICAgICAgdGFibGUuX3JlYWRhYmlsaXR5RGF0YVRhYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIHZhciBjYXB0aW9uID0gdGFibGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJjYXB0aW9uXCIpWzBdO1xuICAgICAgaWYgKGNhcHRpb24gJiYgY2FwdGlvbi5jaGlsZE5vZGVzLmxlbmd0aCkge1xuICAgICAgICB0YWJsZS5fcmVhZGFiaWxpdHlEYXRhVGFibGUgPSB0cnVlO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gSWYgdGhlIHRhYmxlIGhhcyBhIGRlc2NlbmRhbnQgd2l0aCBhbnkgb2YgdGhlc2UgdGFncywgY29uc2lkZXIgYSBkYXRhIHRhYmxlOlxuICAgICAgdmFyIGRhdGFUYWJsZURlc2NlbmRhbnRzID0gW1wiY29sXCIsIFwiY29sZ3JvdXBcIiwgXCJ0Zm9vdFwiLCBcInRoZWFkXCIsIFwidGhcIl07XG4gICAgICB2YXIgZGVzY2VuZGFudEV4aXN0cyA9IGZ1bmN0aW9uICh0YWcpIHtcbiAgICAgICAgcmV0dXJuICEhdGFibGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUodGFnKVswXTtcbiAgICAgIH07XG4gICAgICBpZiAoZGF0YVRhYmxlRGVzY2VuZGFudHMuc29tZShkZXNjZW5kYW50RXhpc3RzKSkge1xuICAgICAgICB0aGlzLmxvZyhcIkRhdGEgdGFibGUgYmVjYXVzZSBmb3VuZCBkYXRhLXkgZGVzY2VuZGFudFwiKTtcbiAgICAgICAgdGFibGUuX3JlYWRhYmlsaXR5RGF0YVRhYmxlID0gdHJ1ZTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIC8vIE5lc3RlZCB0YWJsZXMgaW5kaWNhdGUgYSBsYXlvdXQgdGFibGU6XG4gICAgICBpZiAodGFibGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJ0YWJsZVwiKVswXSkge1xuICAgICAgICB0YWJsZS5fcmVhZGFiaWxpdHlEYXRhVGFibGUgPSBmYWxzZTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIHZhciBzaXplSW5mbyA9IHRoaXMuX2dldFJvd0FuZENvbHVtbkNvdW50KHRhYmxlKTtcblxuICAgICAgaWYgKHNpemVJbmZvLmNvbHVtbnMgPT0gMSB8fCBzaXplSW5mby5yb3dzID09IDEpIHtcbiAgICAgICAgLy8gc2luZ2xlIGNvbHVtL3JvdyB0YWJsZXMgYXJlIGNvbW1vbmx5IHVzZWQgZm9yIHBhZ2UgbGF5b3V0IHB1cnBvc2VzLlxuICAgICAgICB0YWJsZS5fcmVhZGFiaWxpdHlEYXRhVGFibGUgPSBmYWxzZTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGlmIChzaXplSW5mby5yb3dzID49IDEwIHx8IHNpemVJbmZvLmNvbHVtbnMgPiA0KSB7XG4gICAgICAgIHRhYmxlLl9yZWFkYWJpbGl0eURhdGFUYWJsZSA9IHRydWU7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgLy8gTm93IGp1c3QgZ28gYnkgc2l6ZSBlbnRpcmVseTpcbiAgICAgIHRhYmxlLl9yZWFkYWJpbGl0eURhdGFUYWJsZSA9IHNpemVJbmZvLnJvd3MgKiBzaXplSW5mby5jb2x1bW5zID4gMTA7XG4gICAgfVxuICB9LFxuXG4gIC8qIGNvbnZlcnQgaW1hZ2VzIGFuZCBmaWd1cmVzIHRoYXQgaGF2ZSBwcm9wZXJ0aWVzIGxpa2UgZGF0YS1zcmMgaW50byBpbWFnZXMgdGhhdCBjYW4gYmUgbG9hZGVkIHdpdGhvdXQgSlMgKi9cbiAgX2ZpeExhenlJbWFnZXMocm9vdCkge1xuICAgIHRoaXMuX2ZvckVhY2hOb2RlKFxuICAgICAgdGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKHJvb3QsIFtcImltZ1wiLCBcInBpY3R1cmVcIiwgXCJmaWd1cmVcIl0pLFxuICAgICAgZnVuY3Rpb24gKGVsZW0pIHtcbiAgICAgICAgLy8gSW4gc29tZSBzaXRlcyAoZS5nLiBLb3Rha3UpLCB0aGV5IHB1dCAxcHggc3F1YXJlIGltYWdlIGFzIGJhc2U2NCBkYXRhIHVyaSBpbiB0aGUgc3JjIGF0dHJpYnV0ZS5cbiAgICAgICAgLy8gU28sIGhlcmUgd2UgY2hlY2sgaWYgdGhlIGRhdGEgdXJpIGlzIHRvbyBzaG9ydCwganVzdCBtaWdodCBhcyB3ZWxsIHJlbW92ZSBpdC5cbiAgICAgICAgaWYgKGVsZW0uc3JjICYmIHRoaXMuUkVHRVhQUy5iNjREYXRhVXJsLnRlc3QoZWxlbS5zcmMpKSB7XG4gICAgICAgICAgLy8gTWFrZSBzdXJlIGl0J3Mgbm90IFNWRywgYmVjYXVzZSBTVkcgY2FuIGhhdmUgYSBtZWFuaW5nZnVsIGltYWdlIGluIHVuZGVyIDEzMyBieXRlcy5cbiAgICAgICAgICB2YXIgcGFydHMgPSB0aGlzLlJFR0VYUFMuYjY0RGF0YVVybC5leGVjKGVsZW0uc3JjKTtcbiAgICAgICAgICBpZiAocGFydHNbMV0gPT09IFwiaW1hZ2Uvc3ZnK3htbFwiKSB7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgLy8gTWFrZSBzdXJlIHRoaXMgZWxlbWVudCBoYXMgb3RoZXIgYXR0cmlidXRlcyB3aGljaCBjb250YWlucyBpbWFnZS5cbiAgICAgICAgICAvLyBJZiBpdCBkb2Vzbid0LCB0aGVuIHRoaXMgc3JjIGlzIGltcG9ydGFudCBhbmQgc2hvdWxkbid0IGJlIHJlbW92ZWQuXG4gICAgICAgICAgdmFyIHNyY0NvdWxkQmVSZW1vdmVkID0gZmFsc2U7XG4gICAgICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBlbGVtLmF0dHJpYnV0ZXMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAgIHZhciBhdHRyID0gZWxlbS5hdHRyaWJ1dGVzW2ldO1xuICAgICAgICAgICAgaWYgKGF0dHIubmFtZSA9PT0gXCJzcmNcIikge1xuICAgICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgaWYgKC9cXC4oanBnfGpwZWd8cG5nfHdlYnApL2kudGVzdChhdHRyLnZhbHVlKSkge1xuICAgICAgICAgICAgICBzcmNDb3VsZEJlUmVtb3ZlZCA9IHRydWU7XG4gICAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cblxuICAgICAgICAgIC8vIEhlcmUgd2UgYXNzdW1lIGlmIGltYWdlIGlzIGxlc3MgdGhhbiAxMDAgYnl0ZXMgKG9yIDEzMyBhZnRlciBlbmNvZGVkIHRvIGJhc2U2NClcbiAgICAgICAgICAvLyBpdCB3aWxsIGJlIHRvbyBzbWFsbCwgdGhlcmVmb3JlIGl0IG1pZ2h0IGJlIHBsYWNlaG9sZGVyIGltYWdlLlxuICAgICAgICAgIGlmIChzcmNDb3VsZEJlUmVtb3ZlZCkge1xuICAgICAgICAgICAgdmFyIGI2NHN0YXJ0cyA9IHBhcnRzWzBdLmxlbmd0aDtcbiAgICAgICAgICAgIHZhciBiNjRsZW5ndGggPSBlbGVtLnNyYy5sZW5ndGggLSBiNjRzdGFydHM7XG4gICAgICAgICAgICBpZiAoYjY0bGVuZ3RoIDwgMTMzKSB7XG4gICAgICAgICAgICAgIGVsZW0ucmVtb3ZlQXR0cmlidXRlKFwic3JjXCIpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIC8vIGFsc28gY2hlY2sgZm9yIFwibnVsbFwiIHRvIHdvcmsgYXJvdW5kIGh0dHBzOi8vZ2l0aHViLmNvbS9qc2RvbS9qc2RvbS9pc3N1ZXMvMjU4MFxuICAgICAgICBpZiAoXG4gICAgICAgICAgKGVsZW0uc3JjIHx8IChlbGVtLnNyY3NldCAmJiBlbGVtLnNyY3NldCAhPSBcIm51bGxcIikpICYmXG4gICAgICAgICAgIWVsZW0uY2xhc3NOYW1lLnRvTG93ZXJDYXNlKCkuaW5jbHVkZXMoXCJsYXp5XCIpXG4gICAgICAgICkge1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuXG4gICAgICAgIGZvciAodmFyIGogPSAwOyBqIDwgZWxlbS5hdHRyaWJ1dGVzLmxlbmd0aDsgaisrKSB7XG4gICAgICAgICAgYXR0ciA9IGVsZW0uYXR0cmlidXRlc1tqXTtcbiAgICAgICAgICBpZiAoXG4gICAgICAgICAgICBhdHRyLm5hbWUgPT09IFwic3JjXCIgfHxcbiAgICAgICAgICAgIGF0dHIubmFtZSA9PT0gXCJzcmNzZXRcIiB8fFxuICAgICAgICAgICAgYXR0ci5uYW1lID09PSBcImFsdFwiXG4gICAgICAgICAgKSB7XG4gICAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgICB9XG4gICAgICAgICAgdmFyIGNvcHlUbyA9IG51bGw7XG4gICAgICAgICAgaWYgKC9cXC4oanBnfGpwZWd8cG5nfHdlYnApXFxzK1xcZC8udGVzdChhdHRyLnZhbHVlKSkge1xuICAgICAgICAgICAgY29weVRvID0gXCJzcmNzZXRcIjtcbiAgICAgICAgICB9IGVsc2UgaWYgKC9eXFxzKlxcUytcXC4oanBnfGpwZWd8cG5nfHdlYnApXFxTKlxccyokLy50ZXN0KGF0dHIudmFsdWUpKSB7XG4gICAgICAgICAgICBjb3B5VG8gPSBcInNyY1wiO1xuICAgICAgICAgIH1cbiAgICAgICAgICBpZiAoY29weVRvKSB7XG4gICAgICAgICAgICAvL2lmIHRoaXMgaXMgYW4gaW1nIG9yIHBpY3R1cmUsIHNldCB0aGUgYXR0cmlidXRlIGRpcmVjdGx5XG4gICAgICAgICAgICBpZiAoZWxlbS50YWdOYW1lID09PSBcIklNR1wiIHx8IGVsZW0udGFnTmFtZSA9PT0gXCJQSUNUVVJFXCIpIHtcbiAgICAgICAgICAgICAgZWxlbS5zZXRBdHRyaWJ1dGUoY29weVRvLCBhdHRyLnZhbHVlKTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAoXG4gICAgICAgICAgICAgIGVsZW0udGFnTmFtZSA9PT0gXCJGSUdVUkVcIiAmJlxuICAgICAgICAgICAgICAhdGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGVsZW0sIFtcImltZ1wiLCBcInBpY3R1cmVcIl0pLmxlbmd0aFxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgIC8vaWYgdGhlIGl0ZW0gaXMgYSA8ZmlndXJlPiB0aGF0IGRvZXMgbm90IGNvbnRhaW4gYW4gaW1hZ2Ugb3IgcGljdHVyZSwgY3JlYXRlIG9uZSBhbmQgcGxhY2UgaXQgaW5zaWRlIHRoZSBmaWd1cmVcbiAgICAgICAgICAgICAgLy9zZWUgdGhlIG55dGltZXMtMyB0ZXN0Y2FzZSBmb3IgYW4gZXhhbXBsZVxuICAgICAgICAgICAgICB2YXIgaW1nID0gdGhpcy5fZG9jLmNyZWF0ZUVsZW1lbnQoXCJpbWdcIik7XG4gICAgICAgICAgICAgIGltZy5zZXRBdHRyaWJ1dGUoY29weVRvLCBhdHRyLnZhbHVlKTtcbiAgICAgICAgICAgICAgZWxlbS5hcHBlbmRDaGlsZChpbWcpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgICk7XG4gIH0sXG5cbiAgX2dldFRleHREZW5zaXR5KGUsIHRhZ3MpIHtcbiAgICB2YXIgdGV4dExlbmd0aCA9IHRoaXMuX2dldElubmVyVGV4dChlLCB0cnVlKS5sZW5ndGg7XG4gICAgaWYgKHRleHRMZW5ndGggPT09IDApIHtcbiAgICAgIHJldHVybiAwO1xuICAgIH1cbiAgICB2YXIgY2hpbGRyZW5MZW5ndGggPSAwO1xuICAgIHZhciBjaGlsZHJlbiA9IHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhlLCB0YWdzKTtcbiAgICB0aGlzLl9mb3JFYWNoTm9kZShcbiAgICAgIGNoaWxkcmVuLFxuICAgICAgY2hpbGQgPT4gKGNoaWxkcmVuTGVuZ3RoICs9IHRoaXMuX2dldElubmVyVGV4dChjaGlsZCwgdHJ1ZSkubGVuZ3RoKVxuICAgICk7XG4gICAgcmV0dXJuIGNoaWxkcmVuTGVuZ3RoIC8gdGV4dExlbmd0aDtcbiAgfSxcblxuICAvKipcbiAgICogQ2xlYW4gYW4gZWxlbWVudCBvZiBhbGwgdGFncyBvZiB0eXBlIFwidGFnXCIgaWYgdGhleSBsb29rIGZpc2h5LlxuICAgKiBcIkZpc2h5XCIgaXMgYW4gYWxnb3JpdGhtIGJhc2VkIG9uIGNvbnRlbnQgbGVuZ3RoLCBjbGFzc25hbWVzLCBsaW5rIGRlbnNpdHksIG51bWJlciBvZiBpbWFnZXMgJiBlbWJlZHMsIGV0Yy5cbiAgICpcbiAgICogQHJldHVybiB2b2lkXG4gICAqKi9cbiAgX2NsZWFuQ29uZGl0aW9uYWxseShlLCB0YWcpIHtcbiAgICBpZiAoIXRoaXMuX2ZsYWdJc0FjdGl2ZSh0aGlzLkZMQUdfQ0xFQU5fQ09ORElUSU9OQUxMWSkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBHYXRoZXIgY291bnRzIGZvciBvdGhlciB0eXBpY2FsIGVsZW1lbnRzIGVtYmVkZGVkIHdpdGhpbi5cbiAgICAvLyBUcmF2ZXJzZSBiYWNrd2FyZHMgc28gd2UgY2FuIHJlbW92ZSBub2RlcyBhdCB0aGUgc2FtZSB0aW1lXG4gICAgLy8gd2l0aG91dCBlZmZlY3RpbmcgdGhlIHRyYXZlcnNhbC5cbiAgICAvL1xuICAgIC8vIFRPRE86IENvbnNpZGVyIHRha2luZyBpbnRvIGFjY291bnQgb3JpZ2luYWwgY29udGVudFNjb3JlIGhlcmUuXG4gICAgdGhpcy5fcmVtb3ZlTm9kZXModGhpcy5fZ2V0QWxsTm9kZXNXaXRoVGFnKGUsIFt0YWddKSwgZnVuY3Rpb24gKG5vZGUpIHtcbiAgICAgIC8vIEZpcnN0IGNoZWNrIGlmIHRoaXMgbm9kZSBJUyBkYXRhIHRhYmxlLCBpbiB3aGljaCBjYXNlIGRvbid0IHJlbW92ZSBpdC5cbiAgICAgIHZhciBpc0RhdGFUYWJsZSA9IGZ1bmN0aW9uICh0KSB7XG4gICAgICAgIHJldHVybiB0Ll9yZWFkYWJpbGl0eURhdGFUYWJsZTtcbiAgICAgIH07XG5cbiAgICAgIHZhciBpc0xpc3QgPSB0YWcgPT09IFwidWxcIiB8fCB0YWcgPT09IFwib2xcIjtcbiAgICAgIGlmICghaXNMaXN0KSB7XG4gICAgICAgIHZhciBsaXN0TGVuZ3RoID0gMDtcbiAgICAgICAgdmFyIGxpc3ROb2RlcyA9IHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhub2RlLCBbXCJ1bFwiLCBcIm9sXCJdKTtcbiAgICAgICAgdGhpcy5fZm9yRWFjaE5vZGUoXG4gICAgICAgICAgbGlzdE5vZGVzLFxuICAgICAgICAgIGxpc3QgPT4gKGxpc3RMZW5ndGggKz0gdGhpcy5fZ2V0SW5uZXJUZXh0KGxpc3QpLmxlbmd0aClcbiAgICAgICAgKTtcbiAgICAgICAgaXNMaXN0ID0gbGlzdExlbmd0aCAvIHRoaXMuX2dldElubmVyVGV4dChub2RlKS5sZW5ndGggPiAwLjk7XG4gICAgICB9XG5cbiAgICAgIGlmICh0YWcgPT09IFwidGFibGVcIiAmJiBpc0RhdGFUYWJsZShub2RlKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG5cbiAgICAgIC8vIE5leHQgY2hlY2sgaWYgd2UncmUgaW5zaWRlIGEgZGF0YSB0YWJsZSwgaW4gd2hpY2ggY2FzZSBkb24ndCByZW1vdmUgaXQgYXMgd2VsbC5cbiAgICAgIGlmICh0aGlzLl9oYXNBbmNlc3RvclRhZyhub2RlLCBcInRhYmxlXCIsIC0xLCBpc0RhdGFUYWJsZSkpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5faGFzQW5jZXN0b3JUYWcobm9kZSwgXCJjb2RlXCIpKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgLy8ga2VlcCBlbGVtZW50IGlmIGl0IGhhcyBhIGRhdGEgdGFibGVzXG4gICAgICBpZiAoXG4gICAgICAgIFsuLi5ub2RlLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwidGFibGVcIildLnNvbWUoXG4gICAgICAgICAgdGJsID0+IHRibC5fcmVhZGFiaWxpdHlEYXRhVGFibGVcbiAgICAgICAgKVxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgIH1cblxuICAgICAgdmFyIHdlaWdodCA9IHRoaXMuX2dldENsYXNzV2VpZ2h0KG5vZGUpO1xuXG4gICAgICB0aGlzLmxvZyhcIkNsZWFuaW5nIENvbmRpdGlvbmFsbHlcIiwgbm9kZSk7XG5cbiAgICAgIHZhciBjb250ZW50U2NvcmUgPSAwO1xuXG4gICAgICBpZiAod2VpZ2h0ICsgY29udGVudFNjb3JlIDwgMCkge1xuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuX2dldENoYXJDb3VudChub2RlLCBcIixcIikgPCAxMCkge1xuICAgICAgICAvLyBJZiB0aGVyZSBhcmUgbm90IHZlcnkgbWFueSBjb21tYXMsIGFuZCB0aGUgbnVtYmVyIG9mXG4gICAgICAgIC8vIG5vbi1wYXJhZ3JhcGggZWxlbWVudHMgaXMgbW9yZSB0aGFuIHBhcmFncmFwaHMgb3Igb3RoZXJcbiAgICAgICAgLy8gb21pbm91cyBzaWducywgcmVtb3ZlIHRoZSBlbGVtZW50LlxuICAgICAgICB2YXIgcCA9IG5vZGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJwXCIpLmxlbmd0aDtcbiAgICAgICAgdmFyIGltZyA9IG5vZGUuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJpbWdcIikubGVuZ3RoO1xuICAgICAgICB2YXIgbGkgPSBub2RlLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwibGlcIikubGVuZ3RoIC0gMTAwO1xuICAgICAgICB2YXIgaW5wdXQgPSBub2RlLmdldEVsZW1lbnRzQnlUYWdOYW1lKFwiaW5wdXRcIikubGVuZ3RoO1xuICAgICAgICB2YXIgaGVhZGluZ0RlbnNpdHkgPSB0aGlzLl9nZXRUZXh0RGVuc2l0eShub2RlLCBbXG4gICAgICAgICAgXCJoMVwiLFxuICAgICAgICAgIFwiaDJcIixcbiAgICAgICAgICBcImgzXCIsXG4gICAgICAgICAgXCJoNFwiLFxuICAgICAgICAgIFwiaDVcIixcbiAgICAgICAgICBcImg2XCIsXG4gICAgICAgIF0pO1xuXG4gICAgICAgIHZhciBlbWJlZENvdW50ID0gMDtcbiAgICAgICAgdmFyIGVtYmVkcyA9IHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhub2RlLCBbXG4gICAgICAgICAgXCJvYmplY3RcIixcbiAgICAgICAgICBcImVtYmVkXCIsXG4gICAgICAgICAgXCJpZnJhbWVcIixcbiAgICAgICAgXSk7XG5cbiAgICAgICAgZm9yICh2YXIgaSA9IDA7IGkgPCBlbWJlZHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgICAvLyBJZiB0aGlzIGVtYmVkIGhhcyBhdHRyaWJ1dGUgdGhhdCBtYXRjaGVzIHZpZGVvIHJlZ2V4LCBkb24ndCBkZWxldGUgaXQuXG4gICAgICAgICAgZm9yICh2YXIgaiA9IDA7IGogPCBlbWJlZHNbaV0uYXR0cmlidXRlcy5sZW5ndGg7IGorKykge1xuICAgICAgICAgICAgaWYgKHRoaXMuX2FsbG93ZWRWaWRlb1JlZ2V4LnRlc3QoZW1iZWRzW2ldLmF0dHJpYnV0ZXNbal0udmFsdWUpKSB7XG4gICAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG5cbiAgICAgICAgICAvLyBGb3IgZW1iZWQgd2l0aCA8b2JqZWN0PiB0YWcsIGNoZWNrIGlubmVyIEhUTUwgYXMgd2VsbC5cbiAgICAgICAgICBpZiAoXG4gICAgICAgICAgICBlbWJlZHNbaV0udGFnTmFtZSA9PT0gXCJvYmplY3RcIiAmJlxuICAgICAgICAgICAgdGhpcy5fYWxsb3dlZFZpZGVvUmVnZXgudGVzdChlbWJlZHNbaV0uaW5uZXJIVE1MKVxuICAgICAgICAgICkge1xuICAgICAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIGVtYmVkQ291bnQrKztcbiAgICAgICAgfVxuXG4gICAgICAgIHZhciBpbm5lclRleHQgPSB0aGlzLl9nZXRJbm5lclRleHQobm9kZSk7XG5cbiAgICAgICAgLy8gdG9zcyBhbnkgbm9kZSB3aG9zZSBpbm5lciB0ZXh0IGNvbnRhaW5zIG5vdGhpbmcgYnV0IHN1c3BpY2lvdXMgd29yZHNcbiAgICAgICAgaWYgKFxuICAgICAgICAgIHRoaXMuUkVHRVhQUy5hZFdvcmRzLnRlc3QoaW5uZXJUZXh0KSB8fFxuICAgICAgICAgIHRoaXMuUkVHRVhQUy5sb2FkaW5nV29yZHMudGVzdChpbm5lclRleHQpXG4gICAgICAgICkge1xuICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgdmFyIGNvbnRlbnRMZW5ndGggPSBpbm5lclRleHQubGVuZ3RoO1xuICAgICAgICB2YXIgbGlua0RlbnNpdHkgPSB0aGlzLl9nZXRMaW5rRGVuc2l0eShub2RlKTtcbiAgICAgICAgdmFyIHRleHRpc2hUYWdzID0gW1wiU1BBTlwiLCBcIkxJXCIsIFwiVERcIl0uY29uY2F0KFxuICAgICAgICAgIEFycmF5LmZyb20odGhpcy5ESVZfVE9fUF9FTEVNUylcbiAgICAgICAgKTtcbiAgICAgICAgdmFyIHRleHREZW5zaXR5ID0gdGhpcy5fZ2V0VGV4dERlbnNpdHkobm9kZSwgdGV4dGlzaFRhZ3MpO1xuICAgICAgICB2YXIgaXNGaWd1cmVDaGlsZCA9IHRoaXMuX2hhc0FuY2VzdG9yVGFnKG5vZGUsIFwiZmlndXJlXCIpO1xuXG4gICAgICAgIC8vIGFwcGx5IHNoYWRpbmVzcyBjaGVja3MsIHRoZW4gY2hlY2sgZm9yIGV4Y2VwdGlvbnNcbiAgICAgICAgY29uc3Qgc2hvdWxkUmVtb3ZlTm9kZSA9ICgpID0+IHtcbiAgICAgICAgICBjb25zdCBlcnJzID0gW107XG4gICAgICAgICAgaWYgKCFpc0ZpZ3VyZUNoaWxkICYmIGltZyA+IDEgJiYgcCAvIGltZyA8IDAuNSkge1xuICAgICAgICAgICAgZXJycy5wdXNoKGBCYWQgcCB0byBpbWcgcmF0aW8gKGltZz0ke2ltZ30sIHA9JHtwfSlgKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKCFpc0xpc3QgJiYgbGkgPiBwKSB7XG4gICAgICAgICAgICBlcnJzLnB1c2goYFRvbyBtYW55IGxpJ3Mgb3V0c2lkZSBvZiBhIGxpc3QuIChsaT0ke2xpfSA+IHA9JHtwfSlgKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGlucHV0ID4gTWF0aC5mbG9vcihwIC8gMykpIHtcbiAgICAgICAgICAgIGVycnMucHVzaChgVG9vIG1hbnkgaW5wdXRzIHBlciBwLiAoaW5wdXQ9JHtpbnB1dH0sIHA9JHtwfSlgKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKFxuICAgICAgICAgICAgIWlzTGlzdCAmJlxuICAgICAgICAgICAgIWlzRmlndXJlQ2hpbGQgJiZcbiAgICAgICAgICAgIGhlYWRpbmdEZW5zaXR5IDwgMC45ICYmXG4gICAgICAgICAgICBjb250ZW50TGVuZ3RoIDwgMjUgJiZcbiAgICAgICAgICAgIChpbWcgPT09IDAgfHwgaW1nID4gMikgJiZcbiAgICAgICAgICAgIGxpbmtEZW5zaXR5ID4gMFxuICAgICAgICAgICkge1xuICAgICAgICAgICAgZXJycy5wdXNoKFxuICAgICAgICAgICAgICBgU3VzcGljaW91c2x5IHNob3J0LiAoaGVhZGluZ0RlbnNpdHk9JHtoZWFkaW5nRGVuc2l0eX0sIGltZz0ke2ltZ30sIGxpbmtEZW5zaXR5PSR7bGlua0RlbnNpdHl9KWBcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICFpc0xpc3QgJiZcbiAgICAgICAgICAgIHdlaWdodCA8IDI1ICYmXG4gICAgICAgICAgICBsaW5rRGVuc2l0eSA+IDAuMiArIHRoaXMuX2xpbmtEZW5zaXR5TW9kaWZpZXJcbiAgICAgICAgICApIHtcbiAgICAgICAgICAgIGVycnMucHVzaChcbiAgICAgICAgICAgICAgYExvdyB3ZWlnaHQgYW5kIGEgbGl0dGxlIGxpbmt5LiAobGlua0RlbnNpdHk9JHtsaW5rRGVuc2l0eX0pYFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKHdlaWdodCA+PSAyNSAmJiBsaW5rRGVuc2l0eSA+IDAuNSArIHRoaXMuX2xpbmtEZW5zaXR5TW9kaWZpZXIpIHtcbiAgICAgICAgICAgIGVycnMucHVzaChcbiAgICAgICAgICAgICAgYEhpZ2ggd2VpZ2h0IGFuZCBtb3N0bHkgbGlua3MuIChsaW5rRGVuc2l0eT0ke2xpbmtEZW5zaXR5fSlgXG4gICAgICAgICAgICApO1xuICAgICAgICAgIH1cbiAgICAgICAgICBpZiAoKGVtYmVkQ291bnQgPT09IDEgJiYgY29udGVudExlbmd0aCA8IDc1KSB8fCBlbWJlZENvdW50ID4gMSkge1xuICAgICAgICAgICAgZXJycy5wdXNoKFxuICAgICAgICAgICAgICBgU3VzcGljaW91cyBlbWJlZC4gKGVtYmVkQ291bnQ9JHtlbWJlZENvdW50fSwgY29udGVudExlbmd0aD0ke2NvbnRlbnRMZW5ndGh9KWBcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChpbWcgPT09IDAgJiYgdGV4dERlbnNpdHkgPT09IDApIHtcbiAgICAgICAgICAgIGVycnMucHVzaChcbiAgICAgICAgICAgICAgYE5vIHVzZWZ1bCBjb250ZW50LiAoaW1nPSR7aW1nfSwgdGV4dERlbnNpdHk9JHt0ZXh0RGVuc2l0eX0pYFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBpZiAoZXJycy5sZW5ndGgpIHtcbiAgICAgICAgICAgIHRoaXMubG9nKFwiQ2hlY2tzIGZhaWxlZFwiLCBlcnJzKTtcbiAgICAgICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgICAgIH1cblxuICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgfTtcblxuICAgICAgICB2YXIgaGF2ZVRvUmVtb3ZlID0gc2hvdWxkUmVtb3ZlTm9kZSgpO1xuXG4gICAgICAgIC8vIEFsbG93IHNpbXBsZSBsaXN0cyBvZiBpbWFnZXMgdG8gcmVtYWluIGluIHBhZ2VzXG4gICAgICAgIGlmIChpc0xpc3QgJiYgaGF2ZVRvUmVtb3ZlKSB7XG4gICAgICAgICAgZm9yICh2YXIgeCA9IDA7IHggPCBub2RlLmNoaWxkcmVuLmxlbmd0aDsgeCsrKSB7XG4gICAgICAgICAgICBsZXQgY2hpbGQgPSBub2RlLmNoaWxkcmVuW3hdO1xuICAgICAgICAgICAgLy8gRG9uJ3QgZmlsdGVyIGluIGxpc3RzIHdpdGggbGkncyB0aGF0IGNvbnRhaW4gbW9yZSB0aGFuIG9uZSBjaGlsZFxuICAgICAgICAgICAgaWYgKGNoaWxkLmNoaWxkcmVuLmxlbmd0aCA+IDEpIHtcbiAgICAgICAgICAgICAgcmV0dXJuIGhhdmVUb1JlbW92ZTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgbGV0IGxpX2NvdW50ID0gbm9kZS5nZXRFbGVtZW50c0J5VGFnTmFtZShcImxpXCIpLmxlbmd0aDtcbiAgICAgICAgICAvLyBPbmx5IGFsbG93IHRoZSBsaXN0IHRvIHJlbWFpbiBpZiBldmVyeSBsaSBjb250YWlucyBhbiBpbWFnZVxuICAgICAgICAgIGlmIChpbWcgPT0gbGlfY291bnQpIHtcbiAgICAgICAgICAgIHJldHVybiBmYWxzZTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGhhdmVUb1JlbW92ZTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9KTtcbiAgfSxcblxuICAvKipcbiAgICogQ2xlYW4gb3V0IGVsZW1lbnRzIHRoYXQgbWF0Y2ggdGhlIHNwZWNpZmllZCBjb25kaXRpb25zXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50XG4gICAqIEBwYXJhbSBGdW5jdGlvbiBkZXRlcm1pbmVzIHdoZXRoZXIgYSBub2RlIHNob3VsZCBiZSByZW1vdmVkXG4gICAqIEByZXR1cm4gdm9pZFxuICAgKiovXG4gIF9jbGVhbk1hdGNoZWROb2RlcyhlLCBmaWx0ZXIpIHtcbiAgICB2YXIgZW5kT2ZTZWFyY2hNYXJrZXJOb2RlID0gdGhpcy5fZ2V0TmV4dE5vZGUoZSwgdHJ1ZSk7XG4gICAgdmFyIG5leHQgPSB0aGlzLl9nZXROZXh0Tm9kZShlKTtcbiAgICB3aGlsZSAobmV4dCAmJiBuZXh0ICE9IGVuZE9mU2VhcmNoTWFya2VyTm9kZSkge1xuICAgICAgaWYgKGZpbHRlci5jYWxsKHRoaXMsIG5leHQsIG5leHQuY2xhc3NOYW1lICsgXCIgXCIgKyBuZXh0LmlkKSkge1xuICAgICAgICBuZXh0ID0gdGhpcy5fcmVtb3ZlQW5kR2V0TmV4dChuZXh0KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIG5leHQgPSB0aGlzLl9nZXROZXh0Tm9kZShuZXh0KTtcbiAgICAgIH1cbiAgICB9XG4gIH0sXG5cbiAgLyoqXG4gICAqIENsZWFuIG91dCBzcHVyaW91cyBoZWFkZXJzIGZyb20gYW4gRWxlbWVudC5cbiAgICpcbiAgICogQHBhcmFtIEVsZW1lbnRcbiAgICogQHJldHVybiB2b2lkXG4gICAqKi9cbiAgX2NsZWFuSGVhZGVycyhlKSB7XG4gICAgbGV0IGhlYWRpbmdOb2RlcyA9IHRoaXMuX2dldEFsbE5vZGVzV2l0aFRhZyhlLCBbXCJoMVwiLCBcImgyXCJdKTtcbiAgICB0aGlzLl9yZW1vdmVOb2RlcyhoZWFkaW5nTm9kZXMsIGZ1bmN0aW9uIChub2RlKSB7XG4gICAgICBsZXQgc2hvdWxkUmVtb3ZlID0gdGhpcy5fZ2V0Q2xhc3NXZWlnaHQobm9kZSkgPCAwO1xuICAgICAgaWYgKHNob3VsZFJlbW92ZSkge1xuICAgICAgICB0aGlzLmxvZyhcIlJlbW92aW5nIGhlYWRlciB3aXRoIGxvdyBjbGFzcyB3ZWlnaHQ6XCIsIG5vZGUpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIHNob3VsZFJlbW92ZTtcbiAgICB9KTtcbiAgfSxcblxuICAvKipcbiAgICogQ2hlY2sgaWYgdGhpcyBub2RlIGlzIGFuIEgxIG9yIEgyIGVsZW1lbnQgd2hvc2UgY29udGVudCBpcyBtb3N0bHlcbiAgICogdGhlIHNhbWUgYXMgdGhlIGFydGljbGUgdGl0bGUuXG4gICAqXG4gICAqIEBwYXJhbSBFbGVtZW50ICB0aGUgbm9kZSB0byBjaGVjay5cbiAgICogQHJldHVybiBib29sZWFuIGluZGljYXRpbmcgd2hldGhlciB0aGlzIGlzIGEgdGl0bGUtbGlrZSBoZWFkZXIuXG4gICAqL1xuICBfaGVhZGVyRHVwbGljYXRlc1RpdGxlKG5vZGUpIHtcbiAgICBpZiAobm9kZS50YWdOYW1lICE9IFwiSDFcIiAmJiBub2RlLnRhZ05hbWUgIT0gXCJIMlwiKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHZhciBoZWFkaW5nID0gdGhpcy5fZ2V0SW5uZXJUZXh0KG5vZGUsIGZhbHNlKTtcbiAgICB0aGlzLmxvZyhcIkV2YWx1YXRpbmcgc2ltaWxhcml0eSBvZiBoZWFkZXI6XCIsIGhlYWRpbmcsIHRoaXMuX2FydGljbGVUaXRsZSk7XG4gICAgcmV0dXJuIHRoaXMuX3RleHRTaW1pbGFyaXR5KHRoaXMuX2FydGljbGVUaXRsZSwgaGVhZGluZykgPiAwLjc1O1xuICB9LFxuXG4gIF9mbGFnSXNBY3RpdmUoZmxhZykge1xuICAgIHJldHVybiAodGhpcy5fZmxhZ3MgJiBmbGFnKSA+IDA7XG4gIH0sXG5cbiAgX3JlbW92ZUZsYWcoZmxhZykge1xuICAgIHRoaXMuX2ZsYWdzID0gdGhpcy5fZmxhZ3MgJiB+ZmxhZztcbiAgfSxcblxuICBfaXNQcm9iYWJseVZpc2libGUobm9kZSkge1xuICAgIC8vIEhhdmUgdG8gbnVsbC1jaGVjayBub2RlLnN0eWxlIGFuZCBub2RlLmNsYXNzTmFtZS5pbmNsdWRlcyB0byBkZWFsIHdpdGggU1ZHIGFuZCBNYXRoTUwgbm9kZXMuXG4gICAgcmV0dXJuIChcbiAgICAgICghbm9kZS5zdHlsZSB8fCBub2RlLnN0eWxlLmRpc3BsYXkgIT0gXCJub25lXCIpICYmXG4gICAgICAoIW5vZGUuc3R5bGUgfHwgbm9kZS5zdHlsZS52aXNpYmlsaXR5ICE9IFwiaGlkZGVuXCIpICYmXG4gICAgICAhbm9kZS5oYXNBdHRyaWJ1dGUoXCJoaWRkZW5cIikgJiZcbiAgICAgIC8vY2hlY2sgZm9yIFwiZmFsbGJhY2staW1hZ2VcIiBzbyB0aGF0IHdpa2ltZWRpYSBtYXRoIGltYWdlcyBhcmUgZGlzcGxheWVkXG4gICAgICAoIW5vZGUuaGFzQXR0cmlidXRlKFwiYXJpYS1oaWRkZW5cIikgfHxcbiAgICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoXCJhcmlhLWhpZGRlblwiKSAhPSBcInRydWVcIiB8fFxuICAgICAgICAobm9kZS5jbGFzc05hbWUgJiZcbiAgICAgICAgICBub2RlLmNsYXNzTmFtZS5pbmNsdWRlcyAmJlxuICAgICAgICAgIG5vZGUuY2xhc3NOYW1lLmluY2x1ZGVzKFwiZmFsbGJhY2staW1hZ2VcIikpKVxuICAgICk7XG4gIH0sXG5cbiAgLyoqXG4gICAqIFJ1bnMgcmVhZGFiaWxpdHkuXG4gICAqXG4gICAqIFdvcmtmbG93OlxuICAgKiAgMS4gUHJlcCB0aGUgZG9jdW1lbnQgYnkgcmVtb3Zpbmcgc2NyaXB0IHRhZ3MsIGNzcywgZXRjLlxuICAgKiAgMi4gQnVpbGQgcmVhZGFiaWxpdHkncyBET00gdHJlZS5cbiAgICogIDMuIEdyYWIgdGhlIGFydGljbGUgY29udGVudCBmcm9tIHRoZSBjdXJyZW50IGRvbSB0cmVlLlxuICAgKiAgNC4gUmVwbGFjZSB0aGUgY3VycmVudCBET00gdHJlZSB3aXRoIHRoZSBuZXcgb25lLlxuICAgKiAgNS4gUmVhZCBwZWFjZWZ1bGx5LlxuICAgKlxuICAgKiBAcmV0dXJuIHZvaWRcbiAgICoqL1xuICBwYXJzZSgpIHtcbiAgICAvLyBBdm9pZCBwYXJzaW5nIHRvbyBsYXJnZSBkb2N1bWVudHMsIGFzIHBlciBjb25maWd1cmF0aW9uIG9wdGlvblxuICAgIGlmICh0aGlzLl9tYXhFbGVtc1RvUGFyc2UgPiAwKSB7XG4gICAgICB2YXIgbnVtVGFncyA9IHRoaXMuX2RvYy5nZXRFbGVtZW50c0J5VGFnTmFtZShcIipcIikubGVuZ3RoO1xuICAgICAgaWYgKG51bVRhZ3MgPiB0aGlzLl9tYXhFbGVtc1RvUGFyc2UpIHtcbiAgICAgICAgdGhyb3cgbmV3IEVycm9yKFxuICAgICAgICAgIFwiQWJvcnRpbmcgcGFyc2luZyBkb2N1bWVudDsgXCIgKyBudW1UYWdzICsgXCIgZWxlbWVudHMgZm91bmRcIlxuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVud3JhcCBpbWFnZSBmcm9tIG5vc2NyaXB0XG4gICAgdGhpcy5fdW53cmFwTm9zY3JpcHRJbWFnZXModGhpcy5fZG9jKTtcblxuICAgIC8vIEV4dHJhY3QgSlNPTi1MRCBtZXRhZGF0YSBiZWZvcmUgcmVtb3Zpbmcgc2NyaXB0c1xuICAgIHZhciBqc29uTGQgPSB0aGlzLl9kaXNhYmxlSlNPTkxEID8ge30gOiB0aGlzLl9nZXRKU09OTEQodGhpcy5fZG9jKTtcblxuICAgIC8vIFJlbW92ZSBzY3JpcHQgdGFncyBmcm9tIHRoZSBkb2N1bWVudC5cbiAgICB0aGlzLl9yZW1vdmVTY3JpcHRzKHRoaXMuX2RvYyk7XG5cbiAgICB0aGlzLl9wcmVwRG9jdW1lbnQoKTtcblxuICAgIHZhciBtZXRhZGF0YSA9IHRoaXMuX2dldEFydGljbGVNZXRhZGF0YShqc29uTGQpO1xuICAgIHRoaXMuX21ldGFkYXRhID0gbWV0YWRhdGE7XG4gICAgdGhpcy5fYXJ0aWNsZVRpdGxlID0gbWV0YWRhdGEudGl0bGU7XG5cbiAgICB2YXIgYXJ0aWNsZUNvbnRlbnQgPSB0aGlzLl9ncmFiQXJ0aWNsZSgpO1xuICAgIGlmICghYXJ0aWNsZUNvbnRlbnQpIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIHRoaXMubG9nKFwiR3JhYmJlZDogXCIgKyBhcnRpY2xlQ29udGVudC5pbm5lckhUTUwpO1xuXG4gICAgdGhpcy5fcG9zdFByb2Nlc3NDb250ZW50KGFydGljbGVDb250ZW50KTtcblxuICAgIC8vIElmIHdlIGhhdmVuJ3QgZm91bmQgYW4gZXhjZXJwdCBpbiB0aGUgYXJ0aWNsZSdzIG1ldGFkYXRhLCB1c2UgdGhlIGFydGljbGUnc1xuICAgIC8vIGZpcnN0IHBhcmFncmFwaCBhcyB0aGUgZXhjZXJwdC4gVGhpcyBpcyB1c2VkIGZvciBkaXNwbGF5aW5nIGEgcHJldmlldyBvZlxuICAgIC8vIHRoZSBhcnRpY2xlJ3MgY29udGVudC5cbiAgICBpZiAoIW1ldGFkYXRhLmV4Y2VycHQpIHtcbiAgICAgIHZhciBwYXJhZ3JhcGhzID0gYXJ0aWNsZUNvbnRlbnQuZ2V0RWxlbWVudHNCeVRhZ05hbWUoXCJwXCIpO1xuICAgICAgaWYgKHBhcmFncmFwaHMubGVuZ3RoKSB7XG4gICAgICAgIG1ldGFkYXRhLmV4Y2VycHQgPSBwYXJhZ3JhcGhzWzBdLnRleHRDb250ZW50LnRyaW0oKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB2YXIgdGV4dENvbnRlbnQgPSBhcnRpY2xlQ29udGVudC50ZXh0Q29udGVudDtcbiAgICByZXR1cm4ge1xuICAgICAgdGl0bGU6IHRoaXMuX2FydGljbGVUaXRsZSxcbiAgICAgIGJ5bGluZTogbWV0YWRhdGEuYnlsaW5lIHx8IHRoaXMuX2FydGljbGVCeWxpbmUsXG4gICAgICBkaXI6IHRoaXMuX2FydGljbGVEaXIsXG4gICAgICBsYW5nOiB0aGlzLl9hcnRpY2xlTGFuZyxcbiAgICAgIGNvbnRlbnQ6IHRoaXMuX3NlcmlhbGl6ZXIoYXJ0aWNsZUNvbnRlbnQpLFxuICAgICAgdGV4dENvbnRlbnQsXG4gICAgICBsZW5ndGg6IHRleHRDb250ZW50Lmxlbmd0aCxcbiAgICAgIGV4Y2VycHQ6IG1ldGFkYXRhLmV4Y2VycHQsXG4gICAgICBzaXRlTmFtZTogbWV0YWRhdGEuc2l0ZU5hbWUgfHwgdGhpcy5fYXJ0aWNsZVNpdGVOYW1lLFxuICAgICAgcHVibGlzaGVkVGltZTogbWV0YWRhdGEucHVibGlzaGVkVGltZSxcbiAgICB9O1xuICB9LFxufTtcblxuaWYgKHR5cGVvZiBtb2R1bGUgPT09IFwib2JqZWN0XCIpIHtcbiAgLyogZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIG5vLXJlZGVjbGFyZSAqL1xuICAvKiBnbG9iYWwgbW9kdWxlICovXG4gIG1vZHVsZS5leHBvcnRzID0gUmVhZGFiaWxpdHk7XG59XG4iLCIvKlxuICogQ29weXJpZ2h0IChjKSAyMDEwIEFyYzkwIEluY1xuICpcbiAqIExpY2Vuc2VkIHVuZGVyIHRoZSBBcGFjaGUgTGljZW5zZSwgVmVyc2lvbiAyLjAgKHRoZSBcIkxpY2Vuc2VcIik7XG4gKiB5b3UgbWF5IG5vdCB1c2UgdGhpcyBmaWxlIGV4Y2VwdCBpbiBjb21wbGlhbmNlIHdpdGggdGhlIExpY2Vuc2UuXG4gKiBZb3UgbWF5IG9idGFpbiBhIGNvcHkgb2YgdGhlIExpY2Vuc2UgYXRcbiAqXG4gKiAgICAgaHR0cDovL3d3dy5hcGFjaGUub3JnL2xpY2Vuc2VzL0xJQ0VOU0UtMi4wXG4gKlxuICogVW5sZXNzIHJlcXVpcmVkIGJ5IGFwcGxpY2FibGUgbGF3IG9yIGFncmVlZCB0byBpbiB3cml0aW5nLCBzb2Z0d2FyZVxuICogZGlzdHJpYnV0ZWQgdW5kZXIgdGhlIExpY2Vuc2UgaXMgZGlzdHJpYnV0ZWQgb24gYW4gXCJBUyBJU1wiIEJBU0lTLFxuICogV0lUSE9VVCBXQVJSQU5USUVTIE9SIENPTkRJVElPTlMgT0YgQU5ZIEtJTkQsIGVpdGhlciBleHByZXNzIG9yIGltcGxpZWQuXG4gKiBTZWUgdGhlIExpY2Vuc2UgZm9yIHRoZSBzcGVjaWZpYyBsYW5ndWFnZSBnb3Zlcm5pbmcgcGVybWlzc2lvbnMgYW5kXG4gKiBsaW1pdGF0aW9ucyB1bmRlciB0aGUgTGljZW5zZS5cbiAqL1xuXG4vKlxuICogVGhpcyBjb2RlIGlzIGhlYXZpbHkgYmFzZWQgb24gQXJjOTAncyByZWFkYWJpbGl0eS5qcyAoMS43LjEpIHNjcmlwdFxuICogYXZhaWxhYmxlIGF0OiBodHRwOi8vY29kZS5nb29nbGUuY29tL3AvYXJjOTBsYWJzLXJlYWRhYmlsaXR5XG4gKi9cblxudmFyIFJFR0VYUFMgPSB7XG4gIC8vIE5PVEU6IFRoZXNlIHR3byByZWd1bGFyIGV4cHJlc3Npb25zIGFyZSBkdXBsaWNhdGVkIGluXG4gIC8vIFJlYWRhYmlsaXR5LmpzLiBQbGVhc2Uga2VlcCBib3RoIGNvcGllcyBpbiBzeW5jLlxuICB1bmxpa2VseUNhbmRpZGF0ZXM6XG4gICAgLy1hZC18YWkyaHRtbHxiYW5uZXJ8YnJlYWRjcnVtYnN8Y29tYnh8Y29tbWVudHxjb21tdW5pdHl8Y292ZXItd3JhcHxkaXNxdXN8ZXh0cmF8Zm9vdGVyfGdkcHJ8aGVhZGVyfGxlZ2VuZHN8bWVudXxyZWxhdGVkfHJlbWFya3xyZXBsaWVzfHJzc3xzaG91dGJveHxzaWRlYmFyfHNreXNjcmFwZXJ8c29jaWFsfHNwb25zb3J8c3VwcGxlbWVudGFsfGFkLWJyZWFrfGFnZWdhdGV8cGFnaW5hdGlvbnxwYWdlcnxwb3B1cHx5b20tcmVtb3RlL2ksXG4gIG9rTWF5YmVJdHNBQ2FuZGlkYXRlOiAvYW5kfGFydGljbGV8Ym9keXxjb2x1bW58Y29udGVudHxtYWlufHNoYWRvdy9pLFxufTtcblxuZnVuY3Rpb24gaXNOb2RlVmlzaWJsZShub2RlKSB7XG4gIC8vIEhhdmUgdG8gbnVsbC1jaGVjayBub2RlLnN0eWxlIGFuZCBub2RlLmNsYXNzTmFtZS5pbmNsdWRlcyB0byBkZWFsIHdpdGggU1ZHIGFuZCBNYXRoTUwgbm9kZXMuXG4gIHJldHVybiAoXG4gICAgKCFub2RlLnN0eWxlIHx8IG5vZGUuc3R5bGUuZGlzcGxheSAhPSBcIm5vbmVcIikgJiZcbiAgICAhbm9kZS5oYXNBdHRyaWJ1dGUoXCJoaWRkZW5cIikgJiZcbiAgICAvL2NoZWNrIGZvciBcImZhbGxiYWNrLWltYWdlXCIgc28gdGhhdCB3aWtpbWVkaWEgbWF0aCBpbWFnZXMgYXJlIGRpc3BsYXllZFxuICAgICghbm9kZS5oYXNBdHRyaWJ1dGUoXCJhcmlhLWhpZGRlblwiKSB8fFxuICAgICAgbm9kZS5nZXRBdHRyaWJ1dGUoXCJhcmlhLWhpZGRlblwiKSAhPSBcInRydWVcIiB8fFxuICAgICAgKG5vZGUuY2xhc3NOYW1lICYmXG4gICAgICAgIG5vZGUuY2xhc3NOYW1lLmluY2x1ZGVzICYmXG4gICAgICAgIG5vZGUuY2xhc3NOYW1lLmluY2x1ZGVzKFwiZmFsbGJhY2staW1hZ2VcIikpKVxuICApO1xufVxuXG4vKipcbiAqIERlY2lkZXMgd2hldGhlciBvciBub3QgdGhlIGRvY3VtZW50IGlzIHJlYWRlci1hYmxlIHdpdGhvdXQgcGFyc2luZyB0aGUgd2hvbGUgdGhpbmcuXG4gKiBAcGFyYW0ge09iamVjdH0gb3B0aW9ucyBDb25maWd1cmF0aW9uIG9iamVjdC5cbiAqIEBwYXJhbSB7bnVtYmVyfSBbb3B0aW9ucy5taW5Db250ZW50TGVuZ3RoPTE0MF0gVGhlIG1pbmltdW0gbm9kZSBjb250ZW50IGxlbmd0aCB1c2VkIHRvIGRlY2lkZSBpZiB0aGUgZG9jdW1lbnQgaXMgcmVhZGVyYWJsZS5cbiAqIEBwYXJhbSB7bnVtYmVyfSBbb3B0aW9ucy5taW5TY29yZT0yMF0gVGhlIG1pbnVtdW0gY3VtdWxhdGVkICdzY29yZScgdXNlZCB0byBkZXRlcm1pbmUgaWYgdGhlIGRvY3VtZW50IGlzIHJlYWRlcmFibGUuXG4gKiBAcGFyYW0ge0Z1bmN0aW9ufSBbb3B0aW9ucy52aXNpYmlsaXR5Q2hlY2tlcj1pc05vZGVWaXNpYmxlXSBUaGUgZnVuY3Rpb24gdXNlZCB0byBkZXRlcm1pbmUgaWYgYSBub2RlIGlzIHZpc2libGUuXG4gKiBAcmV0dXJuIHtib29sZWFufSBXaGV0aGVyIG9yIG5vdCB3ZSBzdXNwZWN0IFJlYWRhYmlsaXR5LnBhcnNlKCkgd2lsbCBzdWNlZWVkIGF0IHJldHVybmluZyBhbiBhcnRpY2xlIG9iamVjdC5cbiAqL1xuZnVuY3Rpb24gaXNQcm9iYWJseVJlYWRlcmFibGUoZG9jLCBvcHRpb25zID0ge30pIHtcbiAgLy8gRm9yIGJhY2t3YXJkIGNvbXBhdGliaWxpdHkgcmVhc29ucyAnb3B0aW9ucycgY2FuIGVpdGhlciBiZSBhIGNvbmZpZ3VyYXRpb24gb2JqZWN0IG9yIHRoZSBmdW5jdGlvbiB1c2VkXG4gIC8vIHRvIGRldGVybWluZSBpZiBhIG5vZGUgaXMgdmlzaWJsZS5cbiAgaWYgKHR5cGVvZiBvcHRpb25zID09IFwiZnVuY3Rpb25cIikge1xuICAgIG9wdGlvbnMgPSB7IHZpc2liaWxpdHlDaGVja2VyOiBvcHRpb25zIH07XG4gIH1cblxuICB2YXIgZGVmYXVsdE9wdGlvbnMgPSB7XG4gICAgbWluU2NvcmU6IDIwLFxuICAgIG1pbkNvbnRlbnRMZW5ndGg6IDE0MCxcbiAgICB2aXNpYmlsaXR5Q2hlY2tlcjogaXNOb2RlVmlzaWJsZSxcbiAgfTtcbiAgb3B0aW9ucyA9IE9iamVjdC5hc3NpZ24oZGVmYXVsdE9wdGlvbnMsIG9wdGlvbnMpO1xuXG4gIHZhciBub2RlcyA9IGRvYy5xdWVyeVNlbGVjdG9yQWxsKFwicCwgcHJlLCBhcnRpY2xlXCIpO1xuXG4gIC8vIEdldCA8ZGl2PiBub2RlcyB3aGljaCBoYXZlIDxicj4gbm9kZShzKSBhbmQgYXBwZW5kIHRoZW0gaW50byB0aGUgYG5vZGVzYCB2YXJpYWJsZS5cbiAgLy8gU29tZSBhcnRpY2xlcycgRE9NIHN0cnVjdHVyZXMgbWlnaHQgbG9vayBsaWtlXG4gIC8vIDxkaXY+XG4gIC8vICAgU2VudGVuY2VzPGJyPlxuICAvLyAgIDxicj5cbiAgLy8gICBTZW50ZW5jZXM8YnI+XG4gIC8vIDwvZGl2PlxuICB2YXIgYnJOb2RlcyA9IGRvYy5xdWVyeVNlbGVjdG9yQWxsKFwiZGl2ID4gYnJcIik7XG4gIGlmIChick5vZGVzLmxlbmd0aCkge1xuICAgIHZhciBzZXQgPSBuZXcgU2V0KG5vZGVzKTtcbiAgICBbXS5mb3JFYWNoLmNhbGwoYnJOb2RlcywgZnVuY3Rpb24gKG5vZGUpIHtcbiAgICAgIHNldC5hZGQobm9kZS5wYXJlbnROb2RlKTtcbiAgICB9KTtcbiAgICBub2RlcyA9IEFycmF5LmZyb20oc2V0KTtcbiAgfVxuXG4gIHZhciBzY29yZSA9IDA7XG4gIC8vIFRoaXMgaXMgYSBsaXR0bGUgY2hlZWt5LCB3ZSB1c2UgdGhlIGFjY3VtdWxhdG9yICdzY29yZScgdG8gZGVjaWRlIHdoYXQgdG8gcmV0dXJuIGZyb21cbiAgLy8gdGhpcyBjYWxsYmFjazpcbiAgcmV0dXJuIFtdLnNvbWUuY2FsbChub2RlcywgZnVuY3Rpb24gKG5vZGUpIHtcbiAgICBpZiAoIW9wdGlvbnMudmlzaWJpbGl0eUNoZWNrZXIobm9kZSkpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICB2YXIgbWF0Y2hTdHJpbmcgPSBub2RlLmNsYXNzTmFtZSArIFwiIFwiICsgbm9kZS5pZDtcbiAgICBpZiAoXG4gICAgICBSRUdFWFBTLnVubGlrZWx5Q2FuZGlkYXRlcy50ZXN0KG1hdGNoU3RyaW5nKSAmJlxuICAgICAgIVJFR0VYUFMub2tNYXliZUl0c0FDYW5kaWRhdGUudGVzdChtYXRjaFN0cmluZylcbiAgICApIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBpZiAobm9kZS5tYXRjaGVzKFwibGkgcFwiKSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIHZhciB0ZXh0Q29udGVudExlbmd0aCA9IG5vZGUudGV4dENvbnRlbnQudHJpbSgpLmxlbmd0aDtcbiAgICBpZiAodGV4dENvbnRlbnRMZW5ndGggPCBvcHRpb25zLm1pbkNvbnRlbnRMZW5ndGgpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBzY29yZSArPSBNYXRoLnNxcnQodGV4dENvbnRlbnRMZW5ndGggLSBvcHRpb25zLm1pbkNvbnRlbnRMZW5ndGgpO1xuXG4gICAgaWYgKHNjb3JlID4gb3B0aW9ucy5taW5TY29yZSkge1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfVxuICAgIHJldHVybiBmYWxzZTtcbiAgfSk7XG59XG5cbmlmICh0eXBlb2YgbW9kdWxlID09PSBcIm9iamVjdFwiKSB7XG4gIC8qIGVzbGludC1kaXNhYmxlLW5leHQtbGluZSBuby1yZWRlY2xhcmUgKi9cbiAgLyogZ2xvYmFsIG1vZHVsZSAqL1xuICBtb2R1bGUuZXhwb3J0cyA9IGlzUHJvYmFibHlSZWFkZXJhYmxlO1xufVxuIiwiLyogZXNsaW50LWVudiBub2RlICovXG52YXIgUmVhZGFiaWxpdHkgPSByZXF1aXJlKFwiLi9SZWFkYWJpbGl0eVwiKTtcbnZhciBpc1Byb2JhYmx5UmVhZGVyYWJsZSA9IHJlcXVpcmUoXCIuL1JlYWRhYmlsaXR5LXJlYWRlcmFibGVcIik7XG5cbm1vZHVsZS5leHBvcnRzID0ge1xuICBSZWFkYWJpbGl0eSxcbiAgaXNQcm9iYWJseVJlYWRlcmFibGUsXG59O1xuIiwiaW1wb3J0IHsgYnJvd3NlciB9IGZyb20gXCJ3eHQvYnJvd3NlclwiO1xuaW1wb3J0IFR1cm5kb3duU2VydmljZSBmcm9tIFwidHVybmRvd25cIjtcbmltcG9ydCB7IFJlYWRhYmlsaXR5IH0gZnJvbSBcIkBtb3ppbGxhL3JlYWRhYmlsaXR5XCI7XG5cbnR5cGUgRXh0cmFjdFJlc3VsdCA9IHtcbiAgdGl0bGU6IHN0cmluZztcbiAgdXJsOiBzdHJpbmc7XG4gIG1hcmtkb3duOiBzdHJpbmc7XG4gIG1ldGE6IHtcbiAgICBwdWJsaXNoZWQ/OiBzdHJpbmc7XG4gICAgZGVzY3JpcHRpb24/OiBzdHJpbmc7XG4gIH07XG59O1xuXG5mdW5jdGlvbiBnZXRNZXRhKG5hbWU6IHN0cmluZyk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGNvbnN0IGVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihgbWV0YVtuYW1lPVwiJHtuYW1lfVwiXWApIGFzIEhUTUxNZXRhRWxlbWVudCB8IG51bGw7XG4gIHJldHVybiBlbD8uY29udGVudD8udHJpbSgpIHx8IHVuZGVmaW5lZDtcbn1cblxuZnVuY3Rpb24gZ2V0T0cocHJvcGVydHk6IHN0cmluZyk6IHN0cmluZyB8IHVuZGVmaW5lZCB7XG4gIGNvbnN0IGVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihgbWV0YVtwcm9wZXJ0eT1cIiR7cHJvcGVydHl9XCJdYCkgYXMgSFRNTE1ldGFFbGVtZW50IHwgbnVsbDtcbiAgcmV0dXJuIGVsPy5jb250ZW50Py50cmltKCkgfHwgdW5kZWZpbmVkO1xufVxuXG5mdW5jdGlvbiBnZXRQdWJsaXNoZWQoKTogc3RyaW5nIHwgdW5kZWZpbmVkIHtcbiAgY29uc3QgZnJvbU1ldGEgPVxuICAgIGdldE9HKFwiYXJ0aWNsZTpwdWJsaXNoZWRfdGltZVwiKSB8fFxuICAgIGdldE1ldGEoXCJwdWJkYXRlXCIpIHx8XG4gICAgZ2V0TWV0YShcImRhdGVcIikgfHxcbiAgICBnZXRNZXRhKFwicHVibGlzaF9kYXRlXCIpIHx8XG4gICAgdW5kZWZpbmVkO1xuICBpZiAoZnJvbU1ldGEpIHJldHVybiBmcm9tTWV0YTtcbiAgY29uc3QgdGltZUVsID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcihcInRpbWVbZGF0ZXRpbWVdXCIpIGFzIEhUTUxUaW1lRWxlbWVudCB8IG51bGw7XG4gIHJldHVybiB0aW1lRWw/LmdldEF0dHJpYnV0ZShcImRhdGV0aW1lXCIpIHx8IHVuZGVmaW5lZDtcbn1cblxuZnVuY3Rpb24gZXh0cmFjdE1hcmtkb3duKCk6IEV4dHJhY3RSZXN1bHQge1xuICBjb25zdCBkb2NDbG9uZSA9IGRvY3VtZW50LmNsb25lTm9kZSh0cnVlKSBhcyBEb2N1bWVudDtcbiAgZG9jQ2xvbmUucXVlcnlTZWxlY3RvckFsbChcInNjcmlwdCwgc3R5bGUsIG5vc2NyaXB0XCIpLmZvckVhY2goKGVsKSA9PiBlbC5yZW1vdmUoKSk7XG4gIGNvbnN0IHJlYWRlciA9IG5ldyBSZWFkYWJpbGl0eShkb2NDbG9uZSk7XG4gIGNvbnN0IGFydGljbGUgPSByZWFkZXIucGFyc2UoKTtcbiAgY29uc3QgdGl0bGUgPSAoYXJ0aWNsZT8udGl0bGUgfHwgZG9jdW1lbnQudGl0bGUgfHwgXCJcIikudHJpbSgpO1xuICBjb25zdCBodG1sID0gYXJ0aWNsZT8uY29udGVudCB8fCBkb2N1bWVudC5ib2R5LmlubmVySFRNTCB8fCBcIlwiO1xuICBjb25zdCB0dXJuZG93biA9IG5ldyBUdXJuZG93blNlcnZpY2UoeyBoZWFkaW5nU3R5bGU6IFwiYXR4XCIsIGNvZGVCbG9ja1N0eWxlOiBcImZlbmNlZFwiIH0pO1xuICBjb25zdCBtYXJrZG93biA9IHR1cm5kb3duLnR1cm5kb3duKGh0bWwpO1xuICBjb25zdCB1cmwgPSBsb2NhdGlvbi5ocmVmO1xuICBjb25zdCBkZXNjcmlwdGlvbiA9IGdldE1ldGEoXCJkZXNjcmlwdGlvblwiKSB8fCBnZXRPRyhcIm9nOmRlc2NyaXB0aW9uXCIpIHx8IHVuZGVmaW5lZDtcbiAgY29uc3QgcHVibGlzaGVkID0gZ2V0UHVibGlzaGVkKCk7XG4gIHJldHVybiB7IHRpdGxlLCB1cmwsIG1hcmtkb3duLCBtZXRhOiB7IHB1Ymxpc2hlZCwgZGVzY3JpcHRpb24gfSB9O1xufVxuXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb250ZW50U2NyaXB0KHtcbiAgbWF0Y2hlczogW1wiPGFsbF91cmxzPlwiXSxcbiAgbWFpbigpIHtcbiAgICBicm93c2VyLnJ1bnRpbWUub25NZXNzYWdlLmFkZExpc3RlbmVyKChtZXNzYWdlLCBfc2VuZGVyLCBzZW5kUmVzcG9uc2UpID0+IHtcbiAgICAgIGlmIChtZXNzYWdlPy50eXBlID09PSBcImV4dHJhY3QtbWFya2Rvd25cIikge1xuICAgICAgICB0cnkge1xuICAgICAgICAgIGNvbnN0IHJlc3VsdCA9IGV4dHJhY3RNYXJrZG93bigpO1xuICAgICAgICAgIHNlbmRSZXNwb25zZShyZXN1bHQpO1xuICAgICAgICB9IGNhdGNoIChlKSB7XG4gICAgICAgICAgc2VuZFJlc3BvbnNlKHsgZXJyb3I6IFN0cmluZyhlKSB9KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gdHJ1ZTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfSxcbn0pO1xuIiwiZnVuY3Rpb24gcHJpbnQobWV0aG9kLCAuLi5hcmdzKSB7XG4gIGlmIChpbXBvcnQubWV0YS5lbnYuTU9ERSA9PT0gXCJwcm9kdWN0aW9uXCIpIHJldHVybjtcbiAgaWYgKHR5cGVvZiBhcmdzWzBdID09PSBcInN0cmluZ1wiKSB7XG4gICAgY29uc3QgbWVzc2FnZSA9IGFyZ3Muc2hpZnQoKTtcbiAgICBtZXRob2QoYFt3eHRdICR7bWVzc2FnZX1gLCAuLi5hcmdzKTtcbiAgfSBlbHNlIHtcbiAgICBtZXRob2QoXCJbd3h0XVwiLCAuLi5hcmdzKTtcbiAgfVxufVxuZXhwb3J0IGNvbnN0IGxvZ2dlciA9IHtcbiAgZGVidWc6ICguLi5hcmdzKSA9PiBwcmludChjb25zb2xlLmRlYnVnLCAuLi5hcmdzKSxcbiAgbG9nOiAoLi4uYXJncykgPT4gcHJpbnQoY29uc29sZS5sb2csIC4uLmFyZ3MpLFxuICB3YXJuOiAoLi4uYXJncykgPT4gcHJpbnQoY29uc29sZS53YXJuLCAuLi5hcmdzKSxcbiAgZXJyb3I6ICguLi5hcmdzKSA9PiBwcmludChjb25zb2xlLmVycm9yLCAuLi5hcmdzKVxufTtcbiIsImltcG9ydCB7IGJyb3dzZXIgfSBmcm9tIFwid3h0L2Jyb3dzZXJcIjtcbmV4cG9ydCBjbGFzcyBXeHRMb2NhdGlvbkNoYW5nZUV2ZW50IGV4dGVuZHMgRXZlbnQge1xuICBjb25zdHJ1Y3RvcihuZXdVcmwsIG9sZFVybCkge1xuICAgIHN1cGVyKFd4dExvY2F0aW9uQ2hhbmdlRXZlbnQuRVZFTlRfTkFNRSwge30pO1xuICAgIHRoaXMubmV3VXJsID0gbmV3VXJsO1xuICAgIHRoaXMub2xkVXJsID0gb2xkVXJsO1xuICB9XG4gIHN0YXRpYyBFVkVOVF9OQU1FID0gZ2V0VW5pcXVlRXZlbnROYW1lKFwid3h0OmxvY2F0aW9uY2hhbmdlXCIpO1xufVxuZXhwb3J0IGZ1bmN0aW9uIGdldFVuaXF1ZUV2ZW50TmFtZShldmVudE5hbWUpIHtcbiAgcmV0dXJuIGAke2Jyb3dzZXI/LnJ1bnRpbWU/LmlkfToke2ltcG9ydC5tZXRhLmVudi5FTlRSWVBPSU5UfToke2V2ZW50TmFtZX1gO1xufVxuIiwiaW1wb3J0IHsgV3h0TG9jYXRpb25DaGFuZ2VFdmVudCB9IGZyb20gXCIuL2N1c3RvbS1ldmVudHMubWpzXCI7XG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlTG9jYXRpb25XYXRjaGVyKGN0eCkge1xuICBsZXQgaW50ZXJ2YWw7XG4gIGxldCBvbGRVcmw7XG4gIHJldHVybiB7XG4gICAgLyoqXG4gICAgICogRW5zdXJlIHRoZSBsb2NhdGlvbiB3YXRjaGVyIGlzIGFjdGl2ZWx5IGxvb2tpbmcgZm9yIFVSTCBjaGFuZ2VzLiBJZiBpdCdzIGFscmVhZHkgd2F0Y2hpbmcsXG4gICAgICogdGhpcyBpcyBhIG5vb3AuXG4gICAgICovXG4gICAgcnVuKCkge1xuICAgICAgaWYgKGludGVydmFsICE9IG51bGwpIHJldHVybjtcbiAgICAgIG9sZFVybCA9IG5ldyBVUkwobG9jYXRpb24uaHJlZik7XG4gICAgICBpbnRlcnZhbCA9IGN0eC5zZXRJbnRlcnZhbCgoKSA9PiB7XG4gICAgICAgIGxldCBuZXdVcmwgPSBuZXcgVVJMKGxvY2F0aW9uLmhyZWYpO1xuICAgICAgICBpZiAobmV3VXJsLmhyZWYgIT09IG9sZFVybC5ocmVmKSB7XG4gICAgICAgICAgd2luZG93LmRpc3BhdGNoRXZlbnQobmV3IFd4dExvY2F0aW9uQ2hhbmdlRXZlbnQobmV3VXJsLCBvbGRVcmwpKTtcbiAgICAgICAgICBvbGRVcmwgPSBuZXdVcmw7XG4gICAgICAgIH1cbiAgICAgIH0sIDFlMyk7XG4gICAgfVxuICB9O1xufVxuIiwiaW1wb3J0IHsgYnJvd3NlciB9IGZyb20gXCJ3eHQvYnJvd3NlclwiO1xuaW1wb3J0IHsgbG9nZ2VyIH0gZnJvbSBcIi4uL3V0aWxzL2ludGVybmFsL2xvZ2dlci5tanNcIjtcbmltcG9ydCB7XG4gIGdldFVuaXF1ZUV2ZW50TmFtZVxufSBmcm9tIFwiLi9pbnRlcm5hbC9jdXN0b20tZXZlbnRzLm1qc1wiO1xuaW1wb3J0IHsgY3JlYXRlTG9jYXRpb25XYXRjaGVyIH0gZnJvbSBcIi4vaW50ZXJuYWwvbG9jYXRpb24td2F0Y2hlci5tanNcIjtcbmV4cG9ydCBjbGFzcyBDb250ZW50U2NyaXB0Q29udGV4dCB7XG4gIGNvbnN0cnVjdG9yKGNvbnRlbnRTY3JpcHROYW1lLCBvcHRpb25zKSB7XG4gICAgdGhpcy5jb250ZW50U2NyaXB0TmFtZSA9IGNvbnRlbnRTY3JpcHROYW1lO1xuICAgIHRoaXMub3B0aW9ucyA9IG9wdGlvbnM7XG4gICAgdGhpcy5hYm9ydENvbnRyb2xsZXIgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gICAgaWYgKHRoaXMuaXNUb3BGcmFtZSkge1xuICAgICAgdGhpcy5saXN0ZW5Gb3JOZXdlclNjcmlwdHMoeyBpZ25vcmVGaXJzdEV2ZW50OiB0cnVlIH0pO1xuICAgICAgdGhpcy5zdG9wT2xkU2NyaXB0cygpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmxpc3RlbkZvck5ld2VyU2NyaXB0cygpO1xuICAgIH1cbiAgfVxuICBzdGF0aWMgU0NSSVBUX1NUQVJURURfTUVTU0FHRV9UWVBFID0gZ2V0VW5pcXVlRXZlbnROYW1lKFxuICAgIFwid3h0OmNvbnRlbnQtc2NyaXB0LXN0YXJ0ZWRcIlxuICApO1xuICBpc1RvcEZyYW1lID0gd2luZG93LnNlbGYgPT09IHdpbmRvdy50b3A7XG4gIGFib3J0Q29udHJvbGxlcjtcbiAgbG9jYXRpb25XYXRjaGVyID0gY3JlYXRlTG9jYXRpb25XYXRjaGVyKHRoaXMpO1xuICByZWNlaXZlZE1lc3NhZ2VJZHMgPSAvKiBAX19QVVJFX18gKi8gbmV3IFNldCgpO1xuICBnZXQgc2lnbmFsKCkge1xuICAgIHJldHVybiB0aGlzLmFib3J0Q29udHJvbGxlci5zaWduYWw7XG4gIH1cbiAgYWJvcnQocmVhc29uKSB7XG4gICAgcmV0dXJuIHRoaXMuYWJvcnRDb250cm9sbGVyLmFib3J0KHJlYXNvbik7XG4gIH1cbiAgZ2V0IGlzSW52YWxpZCgpIHtcbiAgICBpZiAoYnJvd3Nlci5ydW50aW1lLmlkID09IG51bGwpIHtcbiAgICAgIHRoaXMubm90aWZ5SW52YWxpZGF0ZWQoKTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMuc2lnbmFsLmFib3J0ZWQ7XG4gIH1cbiAgZ2V0IGlzVmFsaWQoKSB7XG4gICAgcmV0dXJuICF0aGlzLmlzSW52YWxpZDtcbiAgfVxuICAvKipcbiAgICogQWRkIGEgbGlzdGVuZXIgdGhhdCBpcyBjYWxsZWQgd2hlbiB0aGUgY29udGVudCBzY3JpcHQncyBjb250ZXh0IGlzIGludmFsaWRhdGVkLlxuICAgKlxuICAgKiBAcmV0dXJucyBBIGZ1bmN0aW9uIHRvIHJlbW92ZSB0aGUgbGlzdGVuZXIuXG4gICAqXG4gICAqIEBleGFtcGxlXG4gICAqIGJyb3dzZXIucnVudGltZS5vbk1lc3NhZ2UuYWRkTGlzdGVuZXIoY2IpO1xuICAgKiBjb25zdCByZW1vdmVJbnZhbGlkYXRlZExpc3RlbmVyID0gY3R4Lm9uSW52YWxpZGF0ZWQoKCkgPT4ge1xuICAgKiAgIGJyb3dzZXIucnVudGltZS5vbk1lc3NhZ2UucmVtb3ZlTGlzdGVuZXIoY2IpO1xuICAgKiB9KVxuICAgKiAvLyAuLi5cbiAgICogcmVtb3ZlSW52YWxpZGF0ZWRMaXN0ZW5lcigpO1xuICAgKi9cbiAgb25JbnZhbGlkYXRlZChjYikge1xuICAgIHRoaXMuc2lnbmFsLmFkZEV2ZW50TGlzdGVuZXIoXCJhYm9ydFwiLCBjYik7XG4gICAgcmV0dXJuICgpID0+IHRoaXMuc2lnbmFsLnJlbW92ZUV2ZW50TGlzdGVuZXIoXCJhYm9ydFwiLCBjYik7XG4gIH1cbiAgLyoqXG4gICAqIFJldHVybiBhIHByb21pc2UgdGhhdCBuZXZlciByZXNvbHZlcy4gVXNlZnVsIGlmIHlvdSBoYXZlIGFuIGFzeW5jIGZ1bmN0aW9uIHRoYXQgc2hvdWxkbid0IHJ1blxuICAgKiBhZnRlciB0aGUgY29udGV4dCBpcyBleHBpcmVkLlxuICAgKlxuICAgKiBAZXhhbXBsZVxuICAgKiBjb25zdCBnZXRWYWx1ZUZyb21TdG9yYWdlID0gYXN5bmMgKCkgPT4ge1xuICAgKiAgIGlmIChjdHguaXNJbnZhbGlkKSByZXR1cm4gY3R4LmJsb2NrKCk7XG4gICAqXG4gICAqICAgLy8gLi4uXG4gICAqIH1cbiAgICovXG4gIGJsb2NrKCkge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZSgoKSA9PiB7XG4gICAgfSk7XG4gIH1cbiAgLyoqXG4gICAqIFdyYXBwZXIgYXJvdW5kIGB3aW5kb3cuc2V0SW50ZXJ2YWxgIHRoYXQgYXV0b21hdGljYWxseSBjbGVhcnMgdGhlIGludGVydmFsIHdoZW4gaW52YWxpZGF0ZWQuXG4gICAqXG4gICAqIEludGVydmFscyBjYW4gYmUgY2xlYXJlZCBieSBjYWxsaW5nIHRoZSBub3JtYWwgYGNsZWFySW50ZXJ2YWxgIGZ1bmN0aW9uLlxuICAgKi9cbiAgc2V0SW50ZXJ2YWwoaGFuZGxlciwgdGltZW91dCkge1xuICAgIGNvbnN0IGlkID0gc2V0SW50ZXJ2YWwoKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuaXNWYWxpZCkgaGFuZGxlcigpO1xuICAgIH0sIHRpbWVvdXQpO1xuICAgIHRoaXMub25JbnZhbGlkYXRlZCgoKSA9PiBjbGVhckludGVydmFsKGlkKSk7XG4gICAgcmV0dXJuIGlkO1xuICB9XG4gIC8qKlxuICAgKiBXcmFwcGVyIGFyb3VuZCBgd2luZG93LnNldFRpbWVvdXRgIHRoYXQgYXV0b21hdGljYWxseSBjbGVhcnMgdGhlIGludGVydmFsIHdoZW4gaW52YWxpZGF0ZWQuXG4gICAqXG4gICAqIFRpbWVvdXRzIGNhbiBiZSBjbGVhcmVkIGJ5IGNhbGxpbmcgdGhlIG5vcm1hbCBgc2V0VGltZW91dGAgZnVuY3Rpb24uXG4gICAqL1xuICBzZXRUaW1lb3V0KGhhbmRsZXIsIHRpbWVvdXQpIHtcbiAgICBjb25zdCBpZCA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuaXNWYWxpZCkgaGFuZGxlcigpO1xuICAgIH0sIHRpbWVvdXQpO1xuICAgIHRoaXMub25JbnZhbGlkYXRlZCgoKSA9PiBjbGVhclRpbWVvdXQoaWQpKTtcbiAgICByZXR1cm4gaWQ7XG4gIH1cbiAgLyoqXG4gICAqIFdyYXBwZXIgYXJvdW5kIGB3aW5kb3cucmVxdWVzdEFuaW1hdGlvbkZyYW1lYCB0aGF0IGF1dG9tYXRpY2FsbHkgY2FuY2VscyB0aGUgcmVxdWVzdCB3aGVuXG4gICAqIGludmFsaWRhdGVkLlxuICAgKlxuICAgKiBDYWxsYmFja3MgY2FuIGJlIGNhbmNlbGVkIGJ5IGNhbGxpbmcgdGhlIG5vcm1hbCBgY2FuY2VsQW5pbWF0aW9uRnJhbWVgIGZ1bmN0aW9uLlxuICAgKi9cbiAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGNhbGxiYWNrKSB7XG4gICAgY29uc3QgaWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKC4uLmFyZ3MpID0+IHtcbiAgICAgIGlmICh0aGlzLmlzVmFsaWQpIGNhbGxiYWNrKC4uLmFyZ3MpO1xuICAgIH0pO1xuICAgIHRoaXMub25JbnZhbGlkYXRlZCgoKSA9PiBjYW5jZWxBbmltYXRpb25GcmFtZShpZCkpO1xuICAgIHJldHVybiBpZDtcbiAgfVxuICAvKipcbiAgICogV3JhcHBlciBhcm91bmQgYHdpbmRvdy5yZXF1ZXN0SWRsZUNhbGxiYWNrYCB0aGF0IGF1dG9tYXRpY2FsbHkgY2FuY2VscyB0aGUgcmVxdWVzdCB3aGVuXG4gICAqIGludmFsaWRhdGVkLlxuICAgKlxuICAgKiBDYWxsYmFja3MgY2FuIGJlIGNhbmNlbGVkIGJ5IGNhbGxpbmcgdGhlIG5vcm1hbCBgY2FuY2VsSWRsZUNhbGxiYWNrYCBmdW5jdGlvbi5cbiAgICovXG4gIHJlcXVlc3RJZGxlQ2FsbGJhY2soY2FsbGJhY2ssIG9wdGlvbnMpIHtcbiAgICBjb25zdCBpZCA9IHJlcXVlc3RJZGxlQ2FsbGJhY2soKC4uLmFyZ3MpID0+IHtcbiAgICAgIGlmICghdGhpcy5zaWduYWwuYWJvcnRlZCkgY2FsbGJhY2soLi4uYXJncyk7XG4gICAgfSwgb3B0aW9ucyk7XG4gICAgdGhpcy5vbkludmFsaWRhdGVkKCgpID0+IGNhbmNlbElkbGVDYWxsYmFjayhpZCkpO1xuICAgIHJldHVybiBpZDtcbiAgfVxuICBhZGRFdmVudExpc3RlbmVyKHRhcmdldCwgdHlwZSwgaGFuZGxlciwgb3B0aW9ucykge1xuICAgIGlmICh0eXBlID09PSBcInd4dDpsb2NhdGlvbmNoYW5nZVwiKSB7XG4gICAgICBpZiAodGhpcy5pc1ZhbGlkKSB0aGlzLmxvY2F0aW9uV2F0Y2hlci5ydW4oKTtcbiAgICB9XG4gICAgdGFyZ2V0LmFkZEV2ZW50TGlzdGVuZXI/LihcbiAgICAgIHR5cGUuc3RhcnRzV2l0aChcInd4dDpcIikgPyBnZXRVbmlxdWVFdmVudE5hbWUodHlwZSkgOiB0eXBlLFxuICAgICAgaGFuZGxlcixcbiAgICAgIHtcbiAgICAgICAgLi4ub3B0aW9ucyxcbiAgICAgICAgc2lnbmFsOiB0aGlzLnNpZ25hbFxuICAgICAgfVxuICAgICk7XG4gIH1cbiAgLyoqXG4gICAqIEBpbnRlcm5hbFxuICAgKiBBYm9ydCB0aGUgYWJvcnQgY29udHJvbGxlciBhbmQgZXhlY3V0ZSBhbGwgYG9uSW52YWxpZGF0ZWRgIGxpc3RlbmVycy5cbiAgICovXG4gIG5vdGlmeUludmFsaWRhdGVkKCkge1xuICAgIHRoaXMuYWJvcnQoXCJDb250ZW50IHNjcmlwdCBjb250ZXh0IGludmFsaWRhdGVkXCIpO1xuICAgIGxvZ2dlci5kZWJ1ZyhcbiAgICAgIGBDb250ZW50IHNjcmlwdCBcIiR7dGhpcy5jb250ZW50U2NyaXB0TmFtZX1cIiBjb250ZXh0IGludmFsaWRhdGVkYFxuICAgICk7XG4gIH1cbiAgc3RvcE9sZFNjcmlwdHMoKSB7XG4gICAgd2luZG93LnBvc3RNZXNzYWdlKFxuICAgICAge1xuICAgICAgICB0eXBlOiBDb250ZW50U2NyaXB0Q29udGV4dC5TQ1JJUFRfU1RBUlRFRF9NRVNTQUdFX1RZUEUsXG4gICAgICAgIGNvbnRlbnRTY3JpcHROYW1lOiB0aGlzLmNvbnRlbnRTY3JpcHROYW1lLFxuICAgICAgICBtZXNzYWdlSWQ6IE1hdGgucmFuZG9tKCkudG9TdHJpbmcoMzYpLnNsaWNlKDIpXG4gICAgICB9LFxuICAgICAgXCIqXCJcbiAgICApO1xuICB9XG4gIHZlcmlmeVNjcmlwdFN0YXJ0ZWRFdmVudChldmVudCkge1xuICAgIGNvbnN0IGlzU2NyaXB0U3RhcnRlZEV2ZW50ID0gZXZlbnQuZGF0YT8udHlwZSA9PT0gQ29udGVudFNjcmlwdENvbnRleHQuU0NSSVBUX1NUQVJURURfTUVTU0FHRV9UWVBFO1xuICAgIGNvbnN0IGlzU2FtZUNvbnRlbnRTY3JpcHQgPSBldmVudC5kYXRhPy5jb250ZW50U2NyaXB0TmFtZSA9PT0gdGhpcy5jb250ZW50U2NyaXB0TmFtZTtcbiAgICBjb25zdCBpc05vdER1cGxpY2F0ZSA9ICF0aGlzLnJlY2VpdmVkTWVzc2FnZUlkcy5oYXMoZXZlbnQuZGF0YT8ubWVzc2FnZUlkKTtcbiAgICByZXR1cm4gaXNTY3JpcHRTdGFydGVkRXZlbnQgJiYgaXNTYW1lQ29udGVudFNjcmlwdCAmJiBpc05vdER1cGxpY2F0ZTtcbiAgfVxuICBsaXN0ZW5Gb3JOZXdlclNjcmlwdHMob3B0aW9ucykge1xuICAgIGxldCBpc0ZpcnN0ID0gdHJ1ZTtcbiAgICBjb25zdCBjYiA9IChldmVudCkgPT4ge1xuICAgICAgaWYgKHRoaXMudmVyaWZ5U2NyaXB0U3RhcnRlZEV2ZW50KGV2ZW50KSkge1xuICAgICAgICB0aGlzLnJlY2VpdmVkTWVzc2FnZUlkcy5hZGQoZXZlbnQuZGF0YS5tZXNzYWdlSWQpO1xuICAgICAgICBjb25zdCB3YXNGaXJzdCA9IGlzRmlyc3Q7XG4gICAgICAgIGlzRmlyc3QgPSBmYWxzZTtcbiAgICAgICAgaWYgKHdhc0ZpcnN0ICYmIG9wdGlvbnM/Lmlnbm9yZUZpcnN0RXZlbnQpIHJldHVybjtcbiAgICAgICAgdGhpcy5ub3RpZnlJbnZhbGlkYXRlZCgpO1xuICAgICAgfVxuICAgIH07XG4gICAgYWRkRXZlbnRMaXN0ZW5lcihcIm1lc3NhZ2VcIiwgY2IpO1xuICAgIHRoaXMub25JbnZhbGlkYXRlZCgoKSA9PiByZW1vdmVFdmVudExpc3RlbmVyKFwibWVzc2FnZVwiLCBjYikpO1xuICB9XG59XG4iXSwibmFtZXMiOlsiZGVmaW5pdGlvbiIsImJyb3dzZXIiLCJfYnJvd3NlciIsInJ1bGVzIiwiaXNCbG9jayIsImlzVm9pZCIsIm5vZGUiLCJuZXh0Iiwicm9vdCIsIlJlYWRhYmlsaXR5IiwiYW5jZXN0b3JzIiwicmVxdWlyZSQkMCIsInJlcXVpcmUkJDEiLCJyZXN1bHQiLCJwcmludCIsImxvZ2dlciJdLCJtYXBwaW5ncyI6Ijs7QUFBTyxXQUFTLG9CQUFvQkEsYUFBWTtBQUM5QyxXQUFPQTtBQUFBLEVBQ1Q7QUNETyxRQUFNQyxZQUFVLFdBQVcsU0FBUyxTQUFTLEtBQ2hELFdBQVcsVUFDWCxXQUFXO0FDRlIsUUFBTSxVQUFVQztBQ0R2QixXQUFTLE9BQVEsYUFBYTtBQUM1QixhQUFTLElBQUksR0FBRyxJQUFJLFVBQVUsUUFBUSxLQUFLO0FBQ3pDLFVBQUksU0FBUyxVQUFVLENBQUM7QUFDeEIsZUFBUyxPQUFPLFFBQVE7QUFDdEIsWUFBSSxPQUFPLGVBQWUsR0FBRyxFQUFHLGFBQVksR0FBRyxJQUFJLE9BQU8sR0FBRztBQUFBLE1BQy9EO0FBQUEsSUFDRjtBQUNBLFdBQU87QUFBQSxFQUNUO0FBRUEsV0FBUyxPQUFRLFdBQVcsT0FBTztBQUNqQyxXQUFPLE1BQU0sUUFBUSxDQUFDLEVBQUUsS0FBSyxTQUFTO0FBQUEsRUFDeEM7QUFFQSxXQUFTLG9CQUFxQixRQUFRO0FBQ3BDLFdBQU8sT0FBTyxRQUFRLFFBQVEsRUFBRTtBQUFBLEVBQ2xDO0FBRUEsV0FBUyxxQkFBc0IsUUFBUTtBQUVyQyxRQUFJLFdBQVcsT0FBTztBQUN0QixXQUFPLFdBQVcsS0FBSyxPQUFPLFdBQVcsQ0FBQyxNQUFNLEtBQU07QUFDdEQsV0FBTyxPQUFPLFVBQVUsR0FBRyxRQUFRO0FBQUEsRUFDckM7QUFFQSxXQUFTLGFBQWMsUUFBUTtBQUM3QixXQUFPLHFCQUFxQixvQkFBb0IsTUFBTSxDQUFDO0FBQUEsRUFDekQ7QUFFQSxNQUFJLGdCQUFnQjtBQUFBLElBQ2xCO0FBQUEsSUFBVztBQUFBLElBQVc7QUFBQSxJQUFTO0FBQUEsSUFBUztBQUFBLElBQWM7QUFBQSxJQUFRO0FBQUEsSUFDOUQ7QUFBQSxJQUFVO0FBQUEsSUFBTTtBQUFBLElBQU87QUFBQSxJQUFPO0FBQUEsSUFBTTtBQUFBLElBQU07QUFBQSxJQUFZO0FBQUEsSUFBYztBQUFBLElBQ3BFO0FBQUEsSUFBVTtBQUFBLElBQVE7QUFBQSxJQUFZO0FBQUEsSUFBTTtBQUFBLElBQU07QUFBQSxJQUFNO0FBQUEsSUFBTTtBQUFBLElBQU07QUFBQSxJQUFNO0FBQUEsSUFDbEU7QUFBQSxJQUFVO0FBQUEsSUFBTTtBQUFBLElBQVE7QUFBQSxJQUFXO0FBQUEsSUFBTTtBQUFBLElBQVE7QUFBQSxJQUFRO0FBQUEsSUFBTztBQUFBLElBQ2hFO0FBQUEsSUFBWTtBQUFBLElBQU07QUFBQSxJQUFVO0FBQUEsSUFBSztBQUFBLElBQU87QUFBQSxJQUFXO0FBQUEsSUFBUztBQUFBLElBQVM7QUFBQSxJQUNyRTtBQUFBLElBQVM7QUFBQSxJQUFNO0FBQUEsSUFBUztBQUFBLElBQU07QUFBQSxFQUNoQztBQUVBLFdBQVMsUUFBUyxNQUFNO0FBQ3RCLFdBQU8sR0FBRyxNQUFNLGFBQWE7QUFBQSxFQUMvQjtBQUVBLE1BQUksZUFBZTtBQUFBLElBQ2pCO0FBQUEsSUFBUTtBQUFBLElBQVE7QUFBQSxJQUFNO0FBQUEsSUFBTztBQUFBLElBQVc7QUFBQSxJQUFTO0FBQUEsSUFBTTtBQUFBLElBQU87QUFBQSxJQUM5RDtBQUFBLElBQVU7QUFBQSxJQUFRO0FBQUEsSUFBUTtBQUFBLElBQVM7QUFBQSxJQUFVO0FBQUEsSUFBUztBQUFBLEVBQ3hEO0FBRUEsV0FBUyxPQUFRLE1BQU07QUFDckIsV0FBTyxHQUFHLE1BQU0sWUFBWTtBQUFBLEVBQzlCO0FBRUEsV0FBUyxRQUFTLE1BQU07QUFDdEIsV0FBTyxJQUFJLE1BQU0sWUFBWTtBQUFBLEVBQy9CO0FBRUEsTUFBSSw4QkFBOEI7QUFBQSxJQUNoQztBQUFBLElBQUs7QUFBQSxJQUFTO0FBQUEsSUFBUztBQUFBLElBQVM7QUFBQSxJQUFTO0FBQUEsSUFBTTtBQUFBLElBQU07QUFBQSxJQUFVO0FBQUEsSUFDL0Q7QUFBQSxJQUFTO0FBQUEsRUFDWDtBQUVBLFdBQVMsc0JBQXVCLE1BQU07QUFDcEMsV0FBTyxHQUFHLE1BQU0sMkJBQTJCO0FBQUEsRUFDN0M7QUFFQSxXQUFTLHVCQUF3QixNQUFNO0FBQ3JDLFdBQU8sSUFBSSxNQUFNLDJCQUEyQjtBQUFBLEVBQzlDO0FBRUEsV0FBUyxHQUFJLE1BQU0sVUFBVTtBQUMzQixXQUFPLFNBQVMsUUFBUSxLQUFLLFFBQVEsS0FBSztBQUFBLEVBQzVDO0FBRUEsV0FBUyxJQUFLLE1BQU0sVUFBVTtBQUM1QixXQUNFLEtBQUssd0JBQ0wsU0FBUyxLQUFLLFNBQVUsU0FBUztBQUMvQixhQUFPLEtBQUsscUJBQXFCLE9BQU8sRUFBRTtBQUFBLElBQzVDLENBQUM7QUFBQSxFQUVMO0FBRUEsTUFBSSxRQUFRLENBQUE7QUFFWixRQUFNLFlBQVk7QUFBQSxJQUNoQixRQUFRO0FBQUEsSUFFUixhQUFhLFNBQVUsU0FBUztBQUM5QixhQUFPLFNBQVMsVUFBVTtBQUFBLElBQzVCO0FBQUEsRUFDRjtBQUVBLFFBQU0sWUFBWTtBQUFBLElBQ2hCLFFBQVE7QUFBQSxJQUVSLGFBQWEsU0FBVSxTQUFTLE1BQU0sU0FBUztBQUM3QyxhQUFPLFFBQVEsS0FBSztBQUFBLElBQ3RCO0FBQUEsRUFDRjtBQUVBLFFBQU0sVUFBVTtBQUFBLElBQ2QsUUFBUSxDQUFDLE1BQU0sTUFBTSxNQUFNLE1BQU0sTUFBTSxJQUFJO0FBQUEsSUFFM0MsYUFBYSxTQUFVLFNBQVMsTUFBTSxTQUFTO0FBQzdDLFVBQUksU0FBUyxPQUFPLEtBQUssU0FBUyxPQUFPLENBQUMsQ0FBQztBQUUzQyxVQUFJLFFBQVEsaUJBQWlCLFlBQVksU0FBUyxHQUFHO0FBQ25ELFlBQUksWUFBWSxPQUFRLFdBQVcsSUFBSSxNQUFNLEtBQU0sUUFBUSxNQUFNO0FBQ2pFLGVBQ0UsU0FBUyxVQUFVLE9BQU8sWUFBWTtBQUFBLE1BRTFDLE9BQU87QUFDTCxlQUFPLFNBQVMsT0FBTyxLQUFLLE1BQU0sSUFBSSxNQUFNLFVBQVU7QUFBQSxNQUN4RDtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRUEsUUFBTSxhQUFhO0FBQUEsSUFDakIsUUFBUTtBQUFBLElBRVIsYUFBYSxTQUFVLFNBQVM7QUFDOUIsZ0JBQVUsYUFBYSxPQUFPLEVBQUUsUUFBUSxPQUFPLElBQUk7QUFDbkQsYUFBTyxTQUFTLFVBQVU7QUFBQSxJQUM1QjtBQUFBLEVBQ0Y7QUFFQSxRQUFNLE9BQU87QUFBQSxJQUNYLFFBQVEsQ0FBQyxNQUFNLElBQUk7QUFBQSxJQUVuQixhQUFhLFNBQVUsU0FBUyxNQUFNO0FBQ3BDLFVBQUksU0FBUyxLQUFLO0FBQ2xCLFVBQUksT0FBTyxhQUFhLFFBQVEsT0FBTyxxQkFBcUIsTUFBTTtBQUNoRSxlQUFPLE9BQU87QUFBQSxNQUNoQixPQUFPO0FBQ0wsZUFBTyxTQUFTLFVBQVU7QUFBQSxNQUM1QjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRUEsUUFBTSxXQUFXO0FBQUEsSUFDZixRQUFRO0FBQUEsSUFFUixhQUFhLFNBQVUsU0FBUyxNQUFNLFNBQVM7QUFDN0MsVUFBSSxTQUFTLFFBQVEsbUJBQW1CO0FBQ3hDLFVBQUksU0FBUyxLQUFLO0FBQ2xCLFVBQUksT0FBTyxhQUFhLE1BQU07QUFDNUIsWUFBSSxRQUFRLE9BQU8sYUFBYSxPQUFPO0FBQ3ZDLFlBQUksUUFBUSxNQUFNLFVBQVUsUUFBUSxLQUFLLE9BQU8sVUFBVSxJQUFJO0FBQzlELGtCQUFVLFFBQVEsT0FBTyxLQUFLLElBQUksUUFBUSxRQUFRLEtBQUs7QUFBQSxNQUN6RDtBQUNBLFVBQUksY0FBYyxNQUFNLEtBQUssT0FBTztBQUNwQyxnQkFBVSxhQUFhLE9BQU8sS0FBSyxjQUFjLE9BQU87QUFDeEQsZ0JBQVUsUUFBUSxRQUFRLFFBQVEsT0FBTyxJQUFJLE9BQU8sT0FBTyxNQUFNLENBQUM7QUFDbEUsYUFDRSxTQUFTLFdBQVcsS0FBSyxjQUFjLE9BQU87QUFBQSxJQUVsRDtBQUFBLEVBQ0Y7QUFFQSxRQUFNLG9CQUFvQjtBQUFBLElBQ3hCLFFBQVEsU0FBVSxNQUFNLFNBQVM7QUFDL0IsYUFDRSxRQUFRLG1CQUFtQixjQUMzQixLQUFLLGFBQWEsU0FDbEIsS0FBSyxjQUNMLEtBQUssV0FBVyxhQUFhO0FBQUEsSUFFakM7QUFBQSxJQUVBLGFBQWEsU0FBVSxTQUFTLE1BQU0sU0FBUztBQUM3QyxhQUNFLGFBQ0EsS0FBSyxXQUFXLFlBQVksUUFBUSxPQUFPLFFBQVEsSUFDbkQ7QUFBQSxJQUVKO0FBQUEsRUFDRjtBQUVBLFFBQU0sa0JBQWtCO0FBQUEsSUFDdEIsUUFBUSxTQUFVLE1BQU0sU0FBUztBQUMvQixhQUNFLFFBQVEsbUJBQW1CLFlBQzNCLEtBQUssYUFBYSxTQUNsQixLQUFLLGNBQ0wsS0FBSyxXQUFXLGFBQWE7QUFBQSxJQUVqQztBQUFBLElBRUEsYUFBYSxTQUFVLFNBQVMsTUFBTSxTQUFTO0FBQzdDLFVBQUksWUFBWSxLQUFLLFdBQVcsYUFBYSxPQUFPLEtBQUs7QUFDekQsVUFBSSxZQUFZLFVBQVUsTUFBTSxnQkFBZ0IsS0FBSyxDQUFDLE1BQU0sRUFBRSxHQUFHLENBQUM7QUFDbEUsVUFBSSxPQUFPLEtBQUssV0FBVztBQUUzQixVQUFJLFlBQVksUUFBUSxNQUFNLE9BQU8sQ0FBQztBQUN0QyxVQUFJLFlBQVk7QUFDaEIsVUFBSSxtQkFBbUIsSUFBSSxPQUFPLE1BQU0sWUFBWSxRQUFRLElBQUk7QUFFaEUsVUFBSTtBQUNKLGFBQVEsUUFBUSxpQkFBaUIsS0FBSyxJQUFJLEdBQUk7QUFDNUMsWUFBSSxNQUFNLENBQUMsRUFBRSxVQUFVLFdBQVc7QUFDaEMsc0JBQVksTUFBTSxDQUFDLEVBQUUsU0FBUztBQUFBLFFBQ2hDO0FBQUEsTUFDRjtBQUVBLFVBQUksUUFBUSxPQUFPLFdBQVcsU0FBUztBQUV2QyxhQUNFLFNBQVMsUUFBUSxXQUFXLE9BQzVCLEtBQUssUUFBUSxPQUFPLEVBQUUsSUFDdEIsT0FBTyxRQUFRO0FBQUEsSUFFbkI7QUFBQSxFQUNGO0FBRUEsUUFBTSxpQkFBaUI7QUFBQSxJQUNyQixRQUFRO0FBQUEsSUFFUixhQUFhLFNBQVUsU0FBUyxNQUFNLFNBQVM7QUFDN0MsYUFBTyxTQUFTLFFBQVEsS0FBSztBQUFBLElBQy9CO0FBQUEsRUFDRjtBQUVBLFFBQU0sYUFBYTtBQUFBLElBQ2pCLFFBQVEsU0FBVSxNQUFNLFNBQVM7QUFDL0IsYUFDRSxRQUFRLGNBQWMsYUFDdEIsS0FBSyxhQUFhLE9BQ2xCLEtBQUssYUFBYSxNQUFNO0FBQUEsSUFFNUI7QUFBQSxJQUVBLGFBQWEsU0FBVSxTQUFTLE1BQU07QUFDcEMsVUFBSSxPQUFPLEtBQUssYUFBYSxNQUFNO0FBQ25DLFVBQUksS0FBTSxRQUFPLEtBQUssUUFBUSxXQUFXLE1BQU07QUFDL0MsVUFBSSxRQUFRLGVBQWUsS0FBSyxhQUFhLE9BQU8sQ0FBQztBQUNyRCxVQUFJLE1BQU8sU0FBUSxPQUFPLE1BQU0sUUFBUSxNQUFNLEtBQUssSUFBSTtBQUN2RCxhQUFPLE1BQU0sVUFBVSxPQUFPLE9BQU8sUUFBUTtBQUFBLElBQy9DO0FBQUEsRUFDRjtBQUVBLFFBQU0sZ0JBQWdCO0FBQUEsSUFDcEIsUUFBUSxTQUFVLE1BQU0sU0FBUztBQUMvQixhQUNFLFFBQVEsY0FBYyxnQkFDdEIsS0FBSyxhQUFhLE9BQ2xCLEtBQUssYUFBYSxNQUFNO0FBQUEsSUFFNUI7QUFBQSxJQUVBLGFBQWEsU0FBVSxTQUFTLE1BQU0sU0FBUztBQUM3QyxVQUFJLE9BQU8sS0FBSyxhQUFhLE1BQU07QUFDbkMsVUFBSSxRQUFRLGVBQWUsS0FBSyxhQUFhLE9BQU8sQ0FBQztBQUNyRCxVQUFJLE1BQU8sU0FBUSxPQUFPLFFBQVE7QUFDbEMsVUFBSTtBQUNKLFVBQUk7QUFFSixjQUFRLFFBQVEsb0JBQWtCO0FBQUEsUUFDaEMsS0FBSztBQUNILHdCQUFjLE1BQU0sVUFBVTtBQUM5QixzQkFBWSxNQUFNLFVBQVUsUUFBUSxPQUFPO0FBQzNDO0FBQUEsUUFDRixLQUFLO0FBQ0gsd0JBQWMsTUFBTSxVQUFVO0FBQzlCLHNCQUFZLE1BQU0sVUFBVSxRQUFRLE9BQU87QUFDM0M7QUFBQSxRQUNGO0FBQ0UsY0FBSSxLQUFLLEtBQUssV0FBVyxTQUFTO0FBQ2xDLHdCQUFjLE1BQU0sVUFBVSxPQUFPLEtBQUs7QUFDMUMsc0JBQVksTUFBTSxLQUFLLFFBQVEsT0FBTztBQUFBLE1BQzlDO0FBRUksV0FBSyxXQUFXLEtBQUssU0FBUztBQUM5QixhQUFPO0FBQUEsSUFDVDtBQUFBLElBRUEsWUFBWSxDQUFBO0FBQUEsSUFFWixRQUFRLFNBQVUsU0FBUztBQUN6QixVQUFJLGFBQWE7QUFDakIsVUFBSSxLQUFLLFdBQVcsUUFBUTtBQUMxQixxQkFBYSxTQUFTLEtBQUssV0FBVyxLQUFLLElBQUksSUFBSTtBQUNuRCxhQUFLLGFBQWE7TUFDcEI7QUFDQSxhQUFPO0FBQUEsSUFDVDtBQUFBLEVBQ0Y7QUFFQSxRQUFNLFdBQVc7QUFBQSxJQUNmLFFBQVEsQ0FBQyxNQUFNLEdBQUc7QUFBQSxJQUVsQixhQUFhLFNBQVUsU0FBUyxNQUFNLFNBQVM7QUFDN0MsVUFBSSxDQUFDLFFBQVEsS0FBSSxFQUFJLFFBQU87QUFDNUIsYUFBTyxRQUFRLGNBQWMsVUFBVSxRQUFRO0FBQUEsSUFDakQ7QUFBQSxFQUNGO0FBRUEsUUFBTSxTQUFTO0FBQUEsSUFDYixRQUFRLENBQUMsVUFBVSxHQUFHO0FBQUEsSUFFdEIsYUFBYSxTQUFVLFNBQVMsTUFBTSxTQUFTO0FBQzdDLFVBQUksQ0FBQyxRQUFRLEtBQUksRUFBSSxRQUFPO0FBQzVCLGFBQU8sUUFBUSxrQkFBa0IsVUFBVSxRQUFRO0FBQUEsSUFDckQ7QUFBQSxFQUNGO0FBRUEsUUFBTSxPQUFPO0FBQUEsSUFDWCxRQUFRLFNBQVUsTUFBTTtBQUN0QixVQUFJLGNBQWMsS0FBSyxtQkFBbUIsS0FBSztBQUMvQyxVQUFJLGNBQWMsS0FBSyxXQUFXLGFBQWEsU0FBUyxDQUFDO0FBRXpELGFBQU8sS0FBSyxhQUFhLFVBQVUsQ0FBQztBQUFBLElBQ3RDO0FBQUEsSUFFQSxhQUFhLFNBQVUsU0FBUztBQUM5QixVQUFJLENBQUMsUUFBUyxRQUFPO0FBQ3JCLGdCQUFVLFFBQVEsUUFBUSxhQUFhLEdBQUc7QUFFMUMsVUFBSSxhQUFhLHNCQUFzQixLQUFLLE9BQU8sSUFBSSxNQUFNO0FBQzdELFVBQUksWUFBWTtBQUNoQixVQUFJLFVBQVUsUUFBUSxNQUFNLE1BQU0sS0FBSyxDQUFBO0FBQ3ZDLGFBQU8sUUFBUSxRQUFRLFNBQVMsTUFBTSxHQUFJLGFBQVksWUFBWTtBQUVsRSxhQUFPLFlBQVksYUFBYSxVQUFVLGFBQWE7QUFBQSxJQUN6RDtBQUFBLEVBQ0Y7QUFFQSxRQUFNLFFBQVE7QUFBQSxJQUNaLFFBQVE7QUFBQSxJQUVSLGFBQWEsU0FBVSxTQUFTLE1BQU07QUFDcEMsVUFBSSxNQUFNLGVBQWUsS0FBSyxhQUFhLEtBQUssQ0FBQztBQUNqRCxVQUFJLE1BQU0sS0FBSyxhQUFhLEtBQUssS0FBSztBQUN0QyxVQUFJLFFBQVEsZUFBZSxLQUFLLGFBQWEsT0FBTyxDQUFDO0FBQ3JELFVBQUksWUFBWSxRQUFRLE9BQU8sUUFBUSxNQUFNO0FBQzdDLGFBQU8sTUFBTSxPQUFPLE1BQU0sT0FBWSxNQUFNLFlBQVksTUFBTTtBQUFBLElBQ2hFO0FBQUEsRUFDRjtBQUVBLFdBQVMsZUFBZ0IsV0FBVztBQUNsQyxXQUFPLFlBQVksVUFBVSxRQUFRLGNBQWMsSUFBSSxJQUFJO0FBQUEsRUFDN0Q7QUFNQSxXQUFTLE1BQU8sU0FBUztBQUN2QixTQUFLLFVBQVU7QUFDZixTQUFLLFFBQVEsQ0FBQTtBQUNiLFNBQUssVUFBVSxDQUFBO0FBRWYsU0FBSyxZQUFZO0FBQUEsTUFDZixhQUFhLFFBQVE7QUFBQSxJQUN6QjtBQUVFLFNBQUssa0JBQWtCLFFBQVE7QUFFL0IsU0FBSyxjQUFjO0FBQUEsTUFDakIsYUFBYSxRQUFRO0FBQUEsSUFDekI7QUFFRSxTQUFLLFFBQVEsQ0FBQTtBQUNiLGFBQVMsT0FBTyxRQUFRLE1BQU8sTUFBSyxNQUFNLEtBQUssUUFBUSxNQUFNLEdBQUcsQ0FBQztBQUFBLEVBQ25FO0FBRUEsUUFBTSxZQUFZO0FBQUEsSUFDaEIsS0FBSyxTQUFVLEtBQUssTUFBTTtBQUN4QixXQUFLLE1BQU0sUUFBUSxJQUFJO0FBQUEsSUFDekI7QUFBQSxJQUVBLE1BQU0sU0FBVSxRQUFRO0FBQ3RCLFdBQUssTUFBTSxRQUFRO0FBQUEsUUFDakI7QUFBQSxRQUNBLGFBQWEsS0FBSztBQUFBLE1BQ3hCLENBQUs7QUFBQSxJQUNIO0FBQUEsSUFFQSxRQUFRLFNBQVUsUUFBUTtBQUN4QixXQUFLLFFBQVEsUUFBUTtBQUFBLFFBQ25CO0FBQUEsUUFDQSxhQUFhLFdBQVk7QUFDdkIsaUJBQU87QUFBQSxRQUNUO0FBQUEsTUFDTixDQUFLO0FBQUEsSUFDSDtBQUFBLElBRUEsU0FBUyxTQUFVLE1BQU07QUFDdkIsVUFBSSxLQUFLLFFBQVMsUUFBTyxLQUFLO0FBQzlCLFVBQUk7QUFFSixVQUFLLE9BQU8sU0FBUyxLQUFLLE9BQU8sTUFBTSxLQUFLLE9BQU8sRUFBSSxRQUFPO0FBQzlELFVBQUssT0FBTyxTQUFTLEtBQUssT0FBTyxNQUFNLEtBQUssT0FBTyxFQUFJLFFBQU87QUFDOUQsVUFBSyxPQUFPLFNBQVMsS0FBSyxTQUFTLE1BQU0sS0FBSyxPQUFPLEVBQUksUUFBTztBQUVoRSxhQUFPLEtBQUs7QUFBQSxJQUNkO0FBQUEsSUFFQSxTQUFTLFNBQVUsSUFBSTtBQUNyQixlQUFTLElBQUksR0FBRyxJQUFJLEtBQUssTUFBTSxRQUFRLElBQUssSUFBRyxLQUFLLE1BQU0sQ0FBQyxHQUFHLENBQUM7QUFBQSxJQUNqRTtBQUFBLEVBQ0Y7QUFFQSxXQUFTLFNBQVVDLFFBQU8sTUFBTSxTQUFTO0FBQ3ZDLGFBQVMsSUFBSSxHQUFHLElBQUlBLE9BQU0sUUFBUSxLQUFLO0FBQ3JDLFVBQUksT0FBT0EsT0FBTSxDQUFDO0FBQ2xCLFVBQUksWUFBWSxNQUFNLE1BQU0sT0FBTyxFQUFHLFFBQU87QUFBQSxJQUMvQztBQUNBLFdBQU87QUFBQSxFQUNUO0FBRUEsV0FBUyxZQUFhLE1BQU0sTUFBTSxTQUFTO0FBQ3pDLFFBQUksU0FBUyxLQUFLO0FBQ2xCLFFBQUksT0FBTyxXQUFXLFVBQVU7QUFDOUIsVUFBSSxXQUFXLEtBQUssU0FBUyxZQUFXLEVBQUksUUFBTztBQUFBLElBQ3JELFdBQVcsTUFBTSxRQUFRLE1BQU0sR0FBRztBQUNoQyxVQUFJLE9BQU8sUUFBUSxLQUFLLFNBQVMsWUFBVyxDQUFFLElBQUksR0FBSSxRQUFPO0FBQUEsSUFDL0QsV0FBVyxPQUFPLFdBQVcsWUFBWTtBQUN2QyxVQUFJLE9BQU8sS0FBSyxNQUFNLE1BQU0sT0FBTyxFQUFHLFFBQU87QUFBQSxJQUMvQyxPQUFPO0FBQ0wsWUFBTSxJQUFJLFVBQVUsbURBQW1EO0FBQUEsSUFDekU7QUFBQSxFQUNGO0FBa0NBLFdBQVMsbUJBQW9CLFNBQVM7QUFDcEMsUUFBSSxVQUFVLFFBQVE7QUFDdEIsUUFBSUMsV0FBVSxRQUFRO0FBQ3RCLFFBQUlDLFVBQVMsUUFBUTtBQUNyQixRQUFJLFFBQVEsUUFBUSxTQUFTLFNBQVVDLE9BQU07QUFDM0MsYUFBT0EsTUFBSyxhQUFhO0FBQUEsSUFDM0I7QUFFQSxRQUFJLENBQUMsUUFBUSxjQUFjLE1BQU0sT0FBTyxFQUFHO0FBRTNDLFFBQUksV0FBVztBQUNmLFFBQUksZ0JBQWdCO0FBRXBCLFFBQUksT0FBTztBQUNYLFFBQUksT0FBTyxLQUFLLE1BQU0sU0FBUyxLQUFLO0FBRXBDLFdBQU8sU0FBUyxTQUFTO0FBQ3ZCLFVBQUksS0FBSyxhQUFhLEtBQUssS0FBSyxhQUFhLEdBQUc7QUFDOUMsWUFBSSxPQUFPLEtBQUssS0FBSyxRQUFRLGVBQWUsR0FBRztBQUUvQyxhQUFLLENBQUMsWUFBWSxLQUFLLEtBQUssU0FBUyxJQUFJLE1BQ3JDLENBQUMsaUJBQWlCLEtBQUssQ0FBQyxNQUFNLEtBQUs7QUFDckMsaUJBQU8sS0FBSyxPQUFPLENBQUM7QUFBQSxRQUN0QjtBQUdBLFlBQUksQ0FBQyxNQUFNO0FBQ1QsaUJBQU8sT0FBTyxJQUFJO0FBQ2xCO0FBQUEsUUFDRjtBQUVBLGFBQUssT0FBTztBQUVaLG1CQUFXO0FBQUEsTUFDYixXQUFXLEtBQUssYUFBYSxHQUFHO0FBQzlCLFlBQUlGLFNBQVEsSUFBSSxLQUFLLEtBQUssYUFBYSxNQUFNO0FBQzNDLGNBQUksVUFBVTtBQUNaLHFCQUFTLE9BQU8sU0FBUyxLQUFLLFFBQVEsTUFBTSxFQUFFO0FBQUEsVUFDaEQ7QUFFQSxxQkFBVztBQUNYLDBCQUFnQjtBQUFBLFFBQ2xCLFdBQVdDLFFBQU8sSUFBSSxLQUFLLE1BQU0sSUFBSSxHQUFHO0FBRXRDLHFCQUFXO0FBQ1gsMEJBQWdCO0FBQUEsUUFDbEIsV0FBVyxVQUFVO0FBRW5CLDBCQUFnQjtBQUFBLFFBQ2xCO0FBQUEsTUFDRixPQUFPO0FBQ0wsZUFBTyxPQUFPLElBQUk7QUFDbEI7QUFBQSxNQUNGO0FBRUEsVUFBSSxXQUFXLEtBQUssTUFBTSxNQUFNLEtBQUs7QUFDckMsYUFBTztBQUNQLGFBQU87QUFBQSxJQUNUO0FBRUEsUUFBSSxVQUFVO0FBQ1osZUFBUyxPQUFPLFNBQVMsS0FBSyxRQUFRLE1BQU0sRUFBRTtBQUM5QyxVQUFJLENBQUMsU0FBUyxNQUFNO0FBQ2xCLGVBQU8sUUFBUTtBQUFBLE1BQ2pCO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFTQSxXQUFTLE9BQVEsTUFBTTtBQUNyQixRQUFJRSxRQUFPLEtBQUssZUFBZSxLQUFLO0FBRXBDLFNBQUssV0FBVyxZQUFZLElBQUk7QUFFaEMsV0FBT0E7QUFBQSxFQUNUO0FBV0EsV0FBUyxLQUFNLE1BQU0sU0FBUyxPQUFPO0FBQ25DLFFBQUssUUFBUSxLQUFLLGVBQWUsV0FBWSxNQUFNLE9BQU8sR0FBRztBQUMzRCxhQUFPLFFBQVEsZUFBZSxRQUFRO0FBQUEsSUFDeEM7QUFFQSxXQUFPLFFBQVEsY0FBYyxRQUFRLGVBQWUsUUFBUTtBQUFBLEVBQzlEO0FBTUEsTUFBSSxPQUFRLE9BQU8sV0FBVyxjQUFjLFNBQVMsQ0FBQTtBQU1yRCxXQUFTLHVCQUF3QjtBQUMvQixRQUFJLFNBQVMsS0FBSztBQUNsQixRQUFJLFdBQVc7QUFJZixRQUFJO0FBRUYsVUFBSSxJQUFJLE9BQU0sRUFBRyxnQkFBZ0IsSUFBSSxXQUFXLEdBQUc7QUFDakQsbUJBQVc7QUFBQSxNQUNiO0FBQUEsSUFDRixTQUFTLEdBQUc7QUFBQSxJQUFDO0FBRWIsV0FBTztBQUFBLEVBQ1Q7QUFFQSxXQUFTLG1CQUFvQjtBQUMzQixRQUFJLFNBQVMsV0FBWTtBQUFBLElBQUM7QUFFMUI7QUFDRSxVQUFJLGlCQUFnQixHQUFJO0FBQ3RCLGVBQU8sVUFBVSxrQkFBa0IsU0FBVSxRQUFRO0FBQ25ELGNBQUksTUFBTSxJQUFJLE9BQU8sY0FBYyxVQUFVO0FBQzdDLGNBQUksYUFBYTtBQUNqQixjQUFJLEtBQUk7QUFDUixjQUFJLE1BQU0sTUFBTTtBQUNoQixjQUFJLE1BQUs7QUFDVCxpQkFBTztBQUFBLFFBQ1Q7QUFBQSxNQUNGLE9BQU87QUFDTCxlQUFPLFVBQVUsa0JBQWtCLFNBQVUsUUFBUTtBQUNuRCxjQUFJLE1BQU0sU0FBUyxlQUFlLG1CQUFtQixFQUFFO0FBQ3ZELGNBQUksS0FBSTtBQUNSLGNBQUksTUFBTSxNQUFNO0FBQ2hCLGNBQUksTUFBSztBQUNULGlCQUFPO0FBQUEsUUFDVDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFFQSxXQUFTLG1CQUFvQjtBQUMzQixRQUFJLGFBQWE7QUFDakIsUUFBSTtBQUNGLGVBQVMsZUFBZSxtQkFBbUIsRUFBRSxFQUFFLEtBQUk7QUFBQSxJQUNyRCxTQUFTLEdBQUc7QUFDVixVQUFJLEtBQUssY0FBZSxjQUFhO0FBQUEsSUFDdkM7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUVBLE1BQUksYUFBYSxxQkFBb0IsSUFBSyxLQUFLLFlBQVksaUJBQWdCO0FBRTNFLFdBQVMsU0FBVSxPQUFPLFNBQVM7QUFDakMsUUFBSUM7QUFDSixRQUFJLE9BQU8sVUFBVSxVQUFVO0FBQzdCLFVBQUksTUFBTSxXQUFVLEVBQUc7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQUlyQixvQ0FBb0MsUUFBUTtBQUFBLFFBQzVDO0FBQUEsTUFDTjtBQUNJLE1BQUFBLFFBQU8sSUFBSSxlQUFlLGVBQWU7QUFBQSxJQUMzQyxPQUFPO0FBQ0wsTUFBQUEsUUFBTyxNQUFNLFVBQVUsSUFBSTtBQUFBLElBQzdCO0FBQ0EsdUJBQW1CO0FBQUEsTUFDakIsU0FBU0E7QUFBQSxNQUNUO0FBQUEsTUFDQTtBQUFBLE1BQ0EsT0FBTyxRQUFRLG1CQUFtQixjQUFjO0FBQUEsSUFDcEQsQ0FBRztBQUVELFdBQU9BO0FBQUEsRUFDVDtBQUVBLE1BQUk7QUFDSixXQUFTLGFBQWM7QUFDckIsa0JBQWMsZUFBZSxJQUFJLFdBQVU7QUFDM0MsV0FBTztBQUFBLEVBQ1Q7QUFFQSxXQUFTLFlBQWEsTUFBTTtBQUMxQixXQUFPLEtBQUssYUFBYSxTQUFTLEtBQUssYUFBYTtBQUFBLEVBQ3REO0FBRUEsV0FBUyxLQUFNLE1BQU0sU0FBUztBQUM1QixTQUFLLFVBQVUsUUFBUSxJQUFJO0FBQzNCLFNBQUssU0FBUyxLQUFLLGFBQWEsVUFBVSxLQUFLLFdBQVc7QUFDMUQsU0FBSyxVQUFVLFFBQVEsSUFBSTtBQUMzQixTQUFLLHFCQUFxQixtQkFBbUIsTUFBTSxPQUFPO0FBQzFELFdBQU87QUFBQSxFQUNUO0FBRUEsV0FBUyxRQUFTLE1BQU07QUFDdEIsV0FDRSxDQUFDLE9BQU8sSUFBSSxLQUNaLENBQUMsc0JBQXNCLElBQUksS0FDM0IsU0FBUyxLQUFLLEtBQUssV0FBVyxLQUM5QixDQUFDLFFBQVEsSUFBSSxLQUNiLENBQUMsdUJBQXVCLElBQUk7QUFBQSxFQUVoQztBQUVBLFdBQVMsbUJBQW9CLE1BQU0sU0FBUztBQUMxQyxRQUFJLEtBQUssV0FBWSxRQUFRLG9CQUFvQixLQUFLLFFBQVM7QUFDN0QsYUFBTyxFQUFFLFNBQVMsSUFBSSxVQUFVLEdBQUU7QUFBQSxJQUNwQztBQUVBLFFBQUksUUFBUSxlQUFlLEtBQUssV0FBVztBQUczQyxRQUFJLE1BQU0sZ0JBQWdCLHNCQUFzQixRQUFRLE1BQU0sT0FBTyxHQUFHO0FBQ3RFLFlBQU0sVUFBVSxNQUFNO0FBQUEsSUFDeEI7QUFHQSxRQUFJLE1BQU0saUJBQWlCLHNCQUFzQixTQUFTLE1BQU0sT0FBTyxHQUFHO0FBQ3hFLFlBQU0sV0FBVyxNQUFNO0FBQUEsSUFDekI7QUFFQSxXQUFPLEVBQUUsU0FBUyxNQUFNLFNBQVMsVUFBVSxNQUFNLFNBQVE7QUFBQSxFQUMzRDtBQUVBLFdBQVMsZUFBZ0IsUUFBUTtBQUMvQixRQUFJLElBQUksT0FBTyxNQUFNLCtEQUErRDtBQUNwRixXQUFPO0FBQUEsTUFDTCxTQUFTLEVBQUUsQ0FBQztBQUFBO0FBQUEsTUFDWixjQUFjLEVBQUUsQ0FBQztBQUFBLE1BQ2pCLGlCQUFpQixFQUFFLENBQUM7QUFBQSxNQUNwQixVQUFVLEVBQUUsQ0FBQztBQUFBO0FBQUEsTUFDYixrQkFBa0IsRUFBRSxDQUFDO0FBQUEsTUFDckIsZUFBZSxFQUFFLENBQUM7QUFBQSxJQUN0QjtBQUFBLEVBQ0E7QUFFQSxXQUFTLHNCQUF1QixNQUFNLE1BQU0sU0FBUztBQUNuRCxRQUFJO0FBQ0osUUFBSTtBQUNKLFFBQUk7QUFFSixRQUFJLFNBQVMsUUFBUTtBQUNuQixnQkFBVSxLQUFLO0FBQ2YsZUFBUztBQUFBLElBQ1gsT0FBTztBQUNMLGdCQUFVLEtBQUs7QUFDZixlQUFTO0FBQUEsSUFDWDtBQUVBLFFBQUksU0FBUztBQUNYLFVBQUksUUFBUSxhQUFhLEdBQUc7QUFDMUIsb0JBQVksT0FBTyxLQUFLLFFBQVEsU0FBUztBQUFBLE1BQzNDLFdBQVcsUUFBUSxvQkFBb0IsUUFBUSxhQUFhLFFBQVE7QUFDbEUsb0JBQVk7QUFBQSxNQUNkLFdBQVcsUUFBUSxhQUFhLEtBQUssQ0FBQyxRQUFRLE9BQU8sR0FBRztBQUN0RCxvQkFBWSxPQUFPLEtBQUssUUFBUSxXQUFXO0FBQUEsTUFDN0M7QUFBQSxJQUNGO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFFQSxNQUFJLFNBQVMsTUFBTSxVQUFVO0FBQzdCLE1BQUksVUFBVTtBQUFBLElBQ1osQ0FBQyxPQUFPLE1BQU07QUFBQSxJQUNkLENBQUMsT0FBTyxLQUFLO0FBQUEsSUFDYixDQUFDLE9BQU8sS0FBSztBQUFBLElBQ2IsQ0FBQyxTQUFTLE1BQU07QUFBQSxJQUNoQixDQUFDLFVBQVUsTUFBTTtBQUFBLElBQ2pCLENBQUMsZUFBZSxPQUFPO0FBQUEsSUFDdkIsQ0FBQyxNQUFNLEtBQUs7QUFBQSxJQUNaLENBQUMsU0FBUyxPQUFPO0FBQUEsSUFDakIsQ0FBQyxPQUFPLEtBQUs7QUFBQSxJQUNiLENBQUMsT0FBTyxLQUFLO0FBQUEsSUFDYixDQUFDLE9BQU8sS0FBSztBQUFBLElBQ2IsQ0FBQyxNQUFNLEtBQUs7QUFBQSxJQUNaLENBQUMsY0FBYyxRQUFRO0FBQUEsRUFDekI7QUFFQSxXQUFTLGdCQUFpQixTQUFTO0FBQ2pDLFFBQUksRUFBRSxnQkFBZ0IsaUJBQWtCLFFBQU8sSUFBSSxnQkFBZ0IsT0FBTztBQUUxRSxRQUFJLFdBQVc7QUFBQSxNQUNiO0FBQUEsTUFDQSxjQUFjO0FBQUEsTUFDZCxJQUFJO0FBQUEsTUFDSixrQkFBa0I7QUFBQSxNQUNsQixnQkFBZ0I7QUFBQSxNQUNoQixPQUFPO0FBQUEsTUFDUCxhQUFhO0FBQUEsTUFDYixpQkFBaUI7QUFBQSxNQUNqQixXQUFXO0FBQUEsTUFDWCxvQkFBb0I7QUFBQSxNQUNwQixJQUFJO0FBQUEsTUFDSixrQkFBa0I7QUFBQSxNQUNsQixrQkFBa0IsU0FBVSxTQUFTLE1BQU07QUFDekMsZUFBTyxLQUFLLFVBQVUsU0FBUztBQUFBLE1BQ2pDO0FBQUEsTUFDQSxpQkFBaUIsU0FBVSxTQUFTLE1BQU07QUFDeEMsZUFBTyxLQUFLLFVBQVUsU0FBUyxLQUFLLFlBQVksU0FBUyxLQUFLO0FBQUEsTUFDaEU7QUFBQSxNQUNBLG9CQUFvQixTQUFVLFNBQVMsTUFBTTtBQUMzQyxlQUFPLEtBQUssVUFBVSxTQUFTLFVBQVUsU0FBUztBQUFBLE1BQ3BEO0FBQUEsSUFDSjtBQUNFLFNBQUssVUFBVSxPQUFPLENBQUEsR0FBSSxVQUFVLE9BQU87QUFDM0MsU0FBSyxRQUFRLElBQUksTUFBTSxLQUFLLE9BQU87QUFBQSxFQUNyQztBQUVBLGtCQUFnQixZQUFZO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxJQVMxQixVQUFVLFNBQVUsT0FBTztBQUN6QixVQUFJLENBQUMsV0FBVyxLQUFLLEdBQUc7QUFDdEIsY0FBTSxJQUFJO0FBQUEsVUFDUixRQUFRO0FBQUEsUUFDaEI7QUFBQSxNQUNJO0FBRUEsVUFBSSxVQUFVLEdBQUksUUFBTztBQUV6QixVQUFJLFNBQVMsUUFBUSxLQUFLLE1BQU0sSUFBSSxTQUFTLE9BQU8sS0FBSyxPQUFPLENBQUM7QUFDakUsYUFBTyxZQUFZLEtBQUssTUFBTSxNQUFNO0FBQUEsSUFDdEM7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLElBVUEsS0FBSyxTQUFVLFFBQVE7QUFDckIsVUFBSSxNQUFNLFFBQVEsTUFBTSxHQUFHO0FBQ3pCLGlCQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sUUFBUSxJQUFLLE1BQUssSUFBSSxPQUFPLENBQUMsQ0FBQztBQUFBLE1BQzVELFdBQVcsT0FBTyxXQUFXLFlBQVk7QUFDdkMsZUFBTyxJQUFJO0FBQUEsTUFDYixPQUFPO0FBQ0wsY0FBTSxJQUFJLFVBQVUsb0RBQW9EO0FBQUEsTUFDMUU7QUFDQSxhQUFPO0FBQUEsSUFDVDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxJQVdBLFNBQVMsU0FBVSxLQUFLLE1BQU07QUFDNUIsV0FBSyxNQUFNLElBQUksS0FBSyxJQUFJO0FBQ3hCLGFBQU87QUFBQSxJQUNUO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxJQVVBLE1BQU0sU0FBVSxRQUFRO0FBQ3RCLFdBQUssTUFBTSxLQUFLLE1BQU07QUFDdEIsYUFBTztBQUFBLElBQ1Q7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLElBVUEsUUFBUSxTQUFVLFFBQVE7QUFDeEIsV0FBSyxNQUFNLE9BQU8sTUFBTTtBQUN4QixhQUFPO0FBQUEsSUFDVDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsSUFVQSxRQUFRLFNBQVUsUUFBUTtBQUN4QixhQUFPLFFBQVEsT0FBTyxTQUFVLGFBQWEsUUFBUTtBQUNuRCxlQUFPLFlBQVksUUFBUSxPQUFPLENBQUMsR0FBRyxPQUFPLENBQUMsQ0FBQztBQUFBLE1BQ2pELEdBQUcsTUFBTTtBQUFBLElBQ1g7QUFBQSxFQUNGO0FBVUEsV0FBUyxRQUFTLFlBQVk7QUFDNUIsUUFBSSxPQUFPO0FBQ1gsV0FBTyxPQUFPLEtBQUssV0FBVyxZQUFZLFNBQVUsUUFBUSxNQUFNO0FBQ2hFLGFBQU8sSUFBSSxLQUFLLE1BQU0sS0FBSyxPQUFPO0FBRWxDLFVBQUksY0FBYztBQUNsQixVQUFJLEtBQUssYUFBYSxHQUFHO0FBQ3ZCLHNCQUFjLEtBQUssU0FBUyxLQUFLLFlBQVksS0FBSyxPQUFPLEtBQUssU0FBUztBQUFBLE1BQ3pFLFdBQVcsS0FBSyxhQUFhLEdBQUc7QUFDOUIsc0JBQWMsbUJBQW1CLEtBQUssTUFBTSxJQUFJO0FBQUEsTUFDbEQ7QUFFQSxhQUFPLEtBQUssUUFBUSxXQUFXO0FBQUEsSUFDakMsR0FBRyxFQUFFO0FBQUEsRUFDUDtBQVVBLFdBQVMsWUFBYSxRQUFRO0FBQzVCLFFBQUksT0FBTztBQUNYLFNBQUssTUFBTSxRQUFRLFNBQVUsTUFBTTtBQUNqQyxVQUFJLE9BQU8sS0FBSyxXQUFXLFlBQVk7QUFDckMsaUJBQVMsS0FBSyxRQUFRLEtBQUssT0FBTyxLQUFLLE9BQU8sQ0FBQztBQUFBLE1BQ2pEO0FBQUEsSUFDRixDQUFDO0FBRUQsV0FBTyxPQUFPLFFBQVEsY0FBYyxFQUFFLEVBQUUsUUFBUSxnQkFBZ0IsRUFBRTtBQUFBLEVBQ3BFO0FBVUEsV0FBUyxtQkFBb0IsTUFBTTtBQUNqQyxRQUFJLE9BQU8sS0FBSyxNQUFNLFFBQVEsSUFBSTtBQUNsQyxRQUFJLFVBQVUsUUFBUSxLQUFLLE1BQU0sSUFBSTtBQUNyQyxRQUFJLGFBQWEsS0FBSztBQUN0QixRQUFJLFdBQVcsV0FBVyxXQUFXLFNBQVUsV0FBVSxRQUFRLEtBQUk7QUFDckUsV0FDRSxXQUFXLFVBQ1gsS0FBSyxZQUFZLFNBQVMsTUFBTSxLQUFLLE9BQU8sSUFDNUMsV0FBVztBQUFBLEVBRWY7QUFXQSxXQUFTLEtBQU0sUUFBUSxhQUFhO0FBQ2xDLFFBQUksS0FBSyxxQkFBcUIsTUFBTTtBQUNwQyxRQUFJLEtBQUssb0JBQW9CLFdBQVc7QUFDeEMsUUFBSSxNQUFNLEtBQUssSUFBSSxPQUFPLFNBQVMsR0FBRyxRQUFRLFlBQVksU0FBUyxHQUFHLE1BQU07QUFDNUUsUUFBSSxZQUFZLE9BQU8sVUFBVSxHQUFHLEdBQUc7QUFFdkMsV0FBTyxLQUFLLFlBQVk7QUFBQSxFQUMxQjtBQVVBLFdBQVMsV0FBWSxPQUFPO0FBQzFCLFdBQ0UsU0FBUyxTQUNQLE9BQU8sVUFBVSxZQUNoQixNQUFNLGFBQ0wsTUFBTSxhQUFhLEtBQUssTUFBTSxhQUFhLEtBQUssTUFBTSxhQUFhO0FBQUEsRUFJM0U7Ozs7Ozs7QUM5NkJBLGVBQVNDLGFBQVksS0FBSyxTQUFTO0FBRWpDLFlBQUksV0FBVyxRQUFRLGlCQUFpQjtBQUN0QyxnQkFBTTtBQUNOLG9CQUFVLFVBQVUsQ0FBQztBQUFBLFFBQ3pCLFdBQWEsQ0FBQyxPQUFPLENBQUMsSUFBSSxpQkFBaUI7QUFDdkMsZ0JBQU0sSUFBSTtBQUFBLFlBQ1I7QUFBQTtRQUVOO0FBQ0Usa0JBQVUsV0FBVyxDQUFBO0FBRXJCLGFBQUssT0FBTztBQUNaLGFBQUssa0JBQWtCLEtBQUssS0FBSyxXQUFXO0FBQzVDLGFBQUssZ0JBQWdCO0FBQ3JCLGFBQUssaUJBQWlCO0FBQ3RCLGFBQUssY0FBYztBQUNuQixhQUFLLG1CQUFtQjtBQUN4QixhQUFLLFlBQVksQ0FBQTtBQUNqQixhQUFLLFlBQVksQ0FBQTtBQUdqQixhQUFLLFNBQVMsQ0FBQyxDQUFDLFFBQVE7QUFDeEIsYUFBSyxtQkFDSCxRQUFRLG1CQUFtQixLQUFLO0FBQ2xDLGFBQUssbUJBQ0gsUUFBUSxtQkFBbUIsS0FBSztBQUNsQyxhQUFLLGlCQUFpQixRQUFRLGlCQUFpQixLQUFLO0FBQ3BELGFBQUsscUJBQXFCLEtBQUssb0JBQW9CO0FBQUEsVUFDakQsUUFBUSxxQkFBcUIsQ0FBQTtBQUFBO0FBRS9CLGFBQUssZUFBZSxDQUFDLENBQUMsUUFBUTtBQUM5QixhQUFLLGNBQ0gsUUFBUSxjQUNSLFNBQVUsSUFBSTtBQUNaLGlCQUFPLEdBQUc7QUFBQSxRQUNoQjtBQUNFLGFBQUssaUJBQWlCLENBQUMsQ0FBQyxRQUFRO0FBQ2hDLGFBQUsscUJBQXFCLFFBQVEscUJBQXFCLEtBQUssUUFBUTtBQUNwRSxhQUFLLHVCQUF1QixRQUFRLHVCQUF1QjtBQUczRCxhQUFLLFNBQ0gsS0FBSyx1QkFDTCxLQUFLLHNCQUNMLEtBQUs7QUFHUCxZQUFJLEtBQUssUUFBUTtBQUNmLGNBQUksVUFBVSxTQUFVLE1BQU07QUFDNUIsZ0JBQUksS0FBSyxZQUFZLEtBQUssV0FBVztBQUNuQyxxQkFBTyxHQUFHLEtBQUssUUFBUSxNQUFNLEtBQUssV0FBVztBQUFBLFlBQ3JEO0FBQ00sZ0JBQUksWUFBWSxNQUFNLEtBQUssS0FBSyxjQUFjLENBQUEsR0FBSSxTQUFVLE1BQU07QUFDaEUscUJBQU8sR0FBRyxLQUFLLElBQUksS0FBSyxLQUFLLEtBQUs7QUFBQSxZQUMxQyxDQUFPLEVBQUUsS0FBSyxHQUFHO0FBQ1gsbUJBQU8sSUFBSSxLQUFLLFNBQVMsSUFBSSxTQUFTO0FBQUEsVUFDNUM7QUFDSSxlQUFLLE1BQU0sV0FBWTtBQUNyQixnQkFBSSxPQUFPLFlBQVksYUFBYTtBQUNsQyxrQkFBSSxPQUFPLE1BQU0sS0FBSyxXQUFXLFNBQU87QUFDdEMsb0JBQUksT0FBTyxJQUFJLFlBQVksS0FBSyxjQUFjO0FBQzVDLHlCQUFPLFFBQVEsR0FBRztBQUFBLGdCQUM5QjtBQUNVLHVCQUFPO0FBQUEsY0FDakIsQ0FBUztBQUNELG1CQUFLLFFBQVEsdUJBQXVCO0FBRXBDLHNCQUFRLElBQUksR0FBRyxJQUFJO0FBQUEsWUFDM0IsV0FBaUIsT0FBTyxTQUFTLGFBQWE7QUFFdEMsa0JBQUksTUFBTSxNQUFNLFVBQVUsSUFDdkIsS0FBSyxXQUFXLFNBQVUsR0FBRztBQUM1Qix1QkFBTyxLQUFLLEVBQUUsV0FBVyxRQUFRLENBQUMsSUFBSTtBQUFBLGNBQ2xELENBQVcsRUFDQSxLQUFLLEdBQUc7QUFDWCxtQkFBSywyQkFBMkIsTUFBTSxJQUFJO0FBQUEsWUFDbEQ7QUFBQSxVQUNBO0FBQUEsUUFDQSxPQUFTO0FBQ0wsZUFBSyxNQUFNLFdBQVk7QUFBQSxVQUFBO0FBQUEsUUFDM0I7QUFBQSxNQUNBO0FBRUEsTUFBQUEsYUFBWSxZQUFZO0FBQUEsUUFDdEIsc0JBQXNCO0FBQUEsUUFDdEIscUJBQXFCO0FBQUEsUUFDckIsMEJBQTBCO0FBQUE7QUFBQSxRQUcxQixjQUFjO0FBQUEsUUFDZCxXQUFXO0FBQUE7QUFBQSxRQUdYLDRCQUE0QjtBQUFBO0FBQUE7QUFBQSxRQUk1QiwwQkFBMEI7QUFBQTtBQUFBLFFBRzFCLHVCQUF1QixrQ0FDcEIsWUFBVyxFQUNYLE1BQU0sR0FBRztBQUFBO0FBQUEsUUFHWix3QkFBd0I7QUFBQTtBQUFBO0FBQUEsUUFJeEIsU0FBUztBQUFBO0FBQUE7QUFBQSxVQUdQLG9CQUNFO0FBQUEsVUFDRixzQkFBc0I7QUFBQSxVQUV0QixVQUNFO0FBQUEsVUFDRixVQUNFO0FBQUEsVUFDRixZQUNFO0FBQUEsVUFDRixRQUFRO0FBQUEsVUFDUixjQUFjO0FBQUEsVUFDZCxXQUFXO0FBQUEsVUFDWCxRQUNFO0FBQUEsVUFDRixlQUFlO0FBQUEsVUFDZixVQUFVO0FBQUEsVUFDVixVQUFVO0FBQUEsVUFDVixVQUFVO0FBQUEsVUFDVixZQUFZO0FBQUEsVUFDWixZQUFZO0FBQUEsVUFDWixTQUFTO0FBQUEsVUFDVCxXQUFXO0FBQUEsVUFDWCxZQUFZO0FBQUE7QUFBQTtBQUFBLFVBR1osUUFBUTtBQUFBO0FBQUEsVUFFUixvQkFDRTtBQUFBO0FBQUEsVUFFRixTQUNFO0FBQUEsVUFDRixjQUNFO0FBQUE7UUFHSixnQkFBZ0I7QUFBQSxVQUNkO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUE7UUFHRixnQkFBZ0Isb0JBQUksSUFBSTtBQUFBLFVBQ3RCO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxRQUNKLENBQUc7QUFBQSxRQUVELHlCQUF5QixDQUFDLE9BQU8sV0FBVyxXQUFXLEtBQUssTUFBTSxJQUFJO0FBQUEsUUFFdEUsMkJBQTJCO0FBQUEsVUFDekI7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBO1FBR0YsaUNBQWlDLENBQUMsU0FBUyxNQUFNLE1BQU0sTUFBTSxLQUFLO0FBQUE7QUFBQTtBQUFBLFFBSWxFLGdCQUFnQjtBQUFBO0FBQUEsVUFFZDtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUEsVUFDQTtBQUFBLFVBQ0E7QUFBQSxVQUNBO0FBQUE7O1FBSUYscUJBQXFCLENBQUMsTUFBTTtBQUFBO0FBQUEsUUFHNUIsaUJBQWlCO0FBQUEsVUFDZixJQUFJO0FBQUEsVUFDSixJQUFJO0FBQUEsVUFDSixLQUFLO0FBQUEsVUFDTCxNQUFNO0FBQUEsVUFDTixNQUFNO0FBQUE7Ozs7Ozs7UUFTUixvQkFBb0IsZ0JBQWdCO0FBRWxDLGVBQUssaUJBQWlCLGNBQWM7QUFFcEMsZUFBSyx3QkFBd0IsY0FBYztBQUUzQyxjQUFJLENBQUMsS0FBSyxjQUFjO0FBRXRCLGlCQUFLLGNBQWMsY0FBYztBQUFBLFVBQ3ZDO0FBQUEsUUFDQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFZRSxhQUFhLFVBQVUsVUFBVTtBQUUvQixjQUFJLEtBQUssbUJBQW1CLFNBQVMsaUJBQWlCO0FBQ3BELGtCQUFNLElBQUksTUFBTSw2Q0FBNkM7QUFBQSxVQUNuRTtBQUNJLG1CQUFTLElBQUksU0FBUyxTQUFTLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDN0MsZ0JBQUksT0FBTyxTQUFTLENBQUM7QUFDckIsZ0JBQUksYUFBYSxLQUFLO0FBQ3RCLGdCQUFJLFlBQVk7QUFDZCxrQkFBSSxDQUFDLFlBQVksU0FBUyxLQUFLLE1BQU0sTUFBTSxHQUFHLFFBQVEsR0FBRztBQUN2RCwyQkFBVyxZQUFZLElBQUk7QUFBQSxjQUNyQztBQUFBLFlBQ0E7QUFBQSxVQUNBO0FBQUEsUUFDQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFTRSxpQkFBaUIsVUFBVSxZQUFZO0FBRXJDLGNBQUksS0FBSyxtQkFBbUIsU0FBUyxpQkFBaUI7QUFDcEQsa0JBQU0sSUFBSSxNQUFNLGlEQUFpRDtBQUFBLFVBQ3ZFO0FBQ0kscUJBQVcsUUFBUSxVQUFVO0FBQzNCLGlCQUFLLFlBQVksTUFBTSxVQUFVO0FBQUEsVUFDdkM7QUFBQSxRQUNBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBYUUsYUFBYSxVQUFVLElBQUk7QUFDekIsZ0JBQU0sVUFBVSxRQUFRLEtBQUssVUFBVSxJQUFJLElBQUk7QUFBQSxRQUNuRDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQWFFLFVBQVUsVUFBVSxJQUFJO0FBQ3RCLGlCQUFPLE1BQU0sVUFBVSxLQUFLLEtBQUssVUFBVSxJQUFJLElBQUk7QUFBQSxRQUN2RDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQWFFLFVBQVUsVUFBVSxJQUFJO0FBQ3RCLGlCQUFPLE1BQU0sVUFBVSxLQUFLLEtBQUssVUFBVSxJQUFJLElBQUk7QUFBQSxRQUN2RDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQWFFLFdBQVcsVUFBVSxJQUFJO0FBQ3ZCLGlCQUFPLE1BQU0sVUFBVSxNQUFNLEtBQUssVUFBVSxJQUFJLElBQUk7QUFBQSxRQUN4RDtBQUFBLFFBRUUsb0JBQW9CLE1BQU0sVUFBVTtBQUNsQyxjQUFJLEtBQUssa0JBQWtCO0FBQ3pCLG1CQUFPLEtBQUssaUJBQWlCLFNBQVMsS0FBSyxHQUFHLENBQUM7QUFBQSxVQUNyRDtBQUNJLGlCQUFPLENBQUEsRUFBRyxPQUFPO0FBQUEsWUFDZixDQUFBO0FBQUEsWUFDQSxTQUFTLElBQUksU0FBVSxLQUFLO0FBQzFCLGtCQUFJLGFBQWEsS0FBSyxxQkFBcUIsR0FBRztBQUM5QyxxQkFBTyxNQUFNLFFBQVEsVUFBVSxJQUFJLGFBQWEsTUFBTSxLQUFLLFVBQVU7QUFBQSxZQUM3RSxDQUFPO0FBQUE7UUFFUDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVVFLGNBQWMsTUFBTTtBQUNsQixjQUFJLG9CQUFvQixLQUFLO0FBQzdCLGNBQUksYUFBYSxLQUFLLGFBQWEsT0FBTyxLQUFLLElBQzVDLE1BQU0sS0FBSyxFQUNYLE9BQU8sU0FBTyxrQkFBa0IsU0FBUyxHQUFHLENBQUMsRUFDN0MsS0FBSyxHQUFHO0FBRVgsY0FBSSxXQUFXO0FBQ2IsaUJBQUssYUFBYSxTQUFTLFNBQVM7QUFBQSxVQUMxQyxPQUFXO0FBQ0wsaUJBQUssZ0JBQWdCLE9BQU87QUFBQSxVQUNsQztBQUVJLGVBQUssT0FBTyxLQUFLLG1CQUFtQixNQUFNLE9BQU8sS0FBSyxvQkFBb0I7QUFDeEUsaUJBQUssY0FBYyxJQUFJO0FBQUEsVUFDN0I7QUFBQSxRQUNBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFRRSxPQUFPLEtBQUs7QUFDVixjQUFJO0FBQ0YsZ0JBQUksSUFBSSxHQUFHO0FBQ1gsbUJBQU87QUFBQSxVQUNiLFFBQVk7QUFDTixtQkFBTztBQUFBLFVBQ2I7QUFBQSxRQUNBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVFFLGlCQUFpQixnQkFBZ0I7QUFDL0IsY0FBSSxVQUFVLEtBQUssS0FBSztBQUN4QixjQUFJLGNBQWMsS0FBSyxLQUFLO0FBQzVCLG1CQUFTLGNBQWMsS0FBSztBQUUxQixnQkFBSSxXQUFXLGVBQWUsSUFBSSxPQUFPLENBQUMsS0FBSyxLQUFLO0FBQ2xELHFCQUFPO0FBQUEsWUFDZjtBQUdNLGdCQUFJO0FBQ0YscUJBQU8sSUFBSSxJQUFJLEtBQUssT0FBTyxFQUFFO0FBQUEsWUFDckMsU0FBZSxJQUFJO0FBQUEsWUFFbkI7QUFDTSxtQkFBTztBQUFBLFVBQ2I7QUFFSSxjQUFJLFFBQVEsS0FBSyxvQkFBb0IsZ0JBQWdCLENBQUMsR0FBRyxDQUFDO0FBQzFELGVBQUssYUFBYSxPQUFPLFNBQVUsTUFBTTtBQUN2QyxnQkFBSSxPQUFPLEtBQUssYUFBYSxNQUFNO0FBQ25DLGdCQUFJLE1BQU07QUFHUixrQkFBSSxLQUFLLFFBQVEsYUFBYSxNQUFNLEdBQUc7QUFFckMsb0JBQ0UsS0FBSyxXQUFXLFdBQVcsS0FDM0IsS0FBSyxXQUFXLENBQUMsRUFBRSxhQUFhLEtBQUssV0FDckM7QUFDQSxzQkFBSSxPQUFPLEtBQUssS0FBSyxlQUFlLEtBQUssV0FBVztBQUNwRCx1QkFBSyxXQUFXLGFBQWEsTUFBTSxJQUFJO0FBQUEsZ0JBQ25ELE9BQWlCO0FBRUwsc0JBQUksWUFBWSxLQUFLLEtBQUssY0FBYyxNQUFNO0FBQzlDLHlCQUFPLEtBQUssWUFBWTtBQUN0Qiw4QkFBVSxZQUFZLEtBQUssVUFBVTtBQUFBLGtCQUNuRDtBQUNZLHVCQUFLLFdBQVcsYUFBYSxXQUFXLElBQUk7QUFBQSxnQkFDeEQ7QUFBQSxjQUNBLE9BQWU7QUFDTCxxQkFBSyxhQUFhLFFBQVEsY0FBYyxJQUFJLENBQUM7QUFBQSxjQUN2RDtBQUFBLFlBQ0E7QUFBQSxVQUNBLENBQUs7QUFFRCxjQUFJLFNBQVMsS0FBSyxvQkFBb0IsZ0JBQWdCO0FBQUEsWUFDcEQ7QUFBQSxZQUNBO0FBQUEsWUFDQTtBQUFBLFlBQ0E7QUFBQSxZQUNBO0FBQUEsWUFDQTtBQUFBLFVBQ04sQ0FBSztBQUVELGVBQUssYUFBYSxRQUFRLFNBQVUsT0FBTztBQUN6QyxnQkFBSSxNQUFNLE1BQU0sYUFBYSxLQUFLO0FBQ2xDLGdCQUFJLFNBQVMsTUFBTSxhQUFhLFFBQVE7QUFDeEMsZ0JBQUksU0FBUyxNQUFNLGFBQWEsUUFBUTtBQUV4QyxnQkFBSSxLQUFLO0FBQ1Asb0JBQU0sYUFBYSxPQUFPLGNBQWMsR0FBRyxDQUFDO0FBQUEsWUFDcEQ7QUFFTSxnQkFBSSxRQUFRO0FBQ1Ysb0JBQU0sYUFBYSxVQUFVLGNBQWMsTUFBTSxDQUFDO0FBQUEsWUFDMUQ7QUFFTSxnQkFBSSxRQUFRO0FBQ1Ysa0JBQUksWUFBWSxPQUFPO0FBQUEsZ0JBQ3JCLEtBQUssUUFBUTtBQUFBLGdCQUNiLFNBQVUsR0FBRyxJQUFJLElBQUksSUFBSTtBQUN2Qix5QkFBTyxjQUFjLEVBQUUsS0FBSyxNQUFNLE1BQU07QUFBQSxnQkFDcEQ7QUFBQTtBQUdRLG9CQUFNLGFBQWEsVUFBVSxTQUFTO0FBQUEsWUFDOUM7QUFBQSxVQUNBLENBQUs7QUFBQSxRQUNMO0FBQUEsUUFFRSx3QkFBd0IsZ0JBQWdCO0FBQ3RDLGNBQUksT0FBTztBQUVYLGlCQUFPLE1BQU07QUFDWCxnQkFDRSxLQUFLLGNBQ0wsQ0FBQyxPQUFPLFNBQVMsRUFBRSxTQUFTLEtBQUssT0FBTyxLQUN4QyxFQUFFLEtBQUssTUFBTSxLQUFLLEdBQUcsV0FBVyxhQUFhLElBQzdDO0FBQ0Esa0JBQUksS0FBSyx5QkFBeUIsSUFBSSxHQUFHO0FBQ3ZDLHVCQUFPLEtBQUssa0JBQWtCLElBQUk7QUFDbEM7QUFBQSxjQUNWLFdBQ1UsS0FBSywyQkFBMkIsTUFBTSxLQUFLLEtBQzNDLEtBQUssMkJBQTJCLE1BQU0sU0FBUyxHQUMvQztBQUNBLG9CQUFJLFFBQVEsS0FBSyxTQUFTLENBQUM7QUFDM0IseUJBQVMsSUFBSSxHQUFHLElBQUksS0FBSyxXQUFXLFFBQVEsS0FBSztBQUMvQyx3QkFBTSxpQkFBaUIsS0FBSyxXQUFXLENBQUMsRUFBRSxXQUFXO0FBQUEsZ0JBQ2pFO0FBQ1UscUJBQUssV0FBVyxhQUFhLE9BQU8sSUFBSTtBQUN4Qyx1QkFBTztBQUNQO0FBQUEsY0FDVjtBQUFBLFlBQ0E7QUFFTSxtQkFBTyxLQUFLLGFBQWEsSUFBSTtBQUFBLFVBQ25DO0FBQUEsUUFDQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQU9FLG1CQUFtQjtBQUNqQixjQUFJLE1BQU0sS0FBSztBQUNmLGNBQUksV0FBVztBQUNmLGNBQUksWUFBWTtBQUVoQixjQUFJO0FBQ0YsdUJBQVcsWUFBWSxJQUFJLE1BQU0sS0FBSTtBQUdyQyxnQkFBSSxPQUFPLGFBQWEsVUFBVTtBQUNoQyx5QkFBVyxZQUFZLEtBQUs7QUFBQSxnQkFDMUIsSUFBSSxxQkFBcUIsT0FBTyxFQUFFLENBQUM7QUFBQTtZQUU3QztBQUFBLFVBQ0EsU0FBYSxHQUFHO0FBQUEsVUFFaEI7QUFFSSxjQUFJLGlDQUFpQztBQUNyQyxtQkFBUyxVQUFVLEtBQUs7QUFDdEIsbUJBQU8sSUFBSSxNQUFNLEtBQUssRUFBRTtBQUFBLFVBQzlCO0FBR0ksY0FBSSxpQkFBaUIsS0FBSyxRQUFRLEdBQUc7QUFDbkMsNkNBQWlDLGFBQWEsS0FBSyxRQUFRO0FBQzNELGdCQUFJLGdCQUFnQixNQUFNLEtBQUssVUFBVSxTQUFTLGtCQUFrQixDQUFDO0FBQ3JFLHVCQUFXLFVBQVUsVUFBVSxHQUFHLGNBQWMsSUFBRyxFQUFHLEtBQUs7QUFHM0QsZ0JBQUksVUFBVSxRQUFRLElBQUksR0FBRztBQUMzQix5QkFBVyxVQUFVLFFBQVEsaUNBQWlDLEVBQUU7QUFBQSxZQUN4RTtBQUFBLFVBQ0EsV0FBZSxTQUFTLFNBQVMsSUFBSSxHQUFHO0FBR2xDLGdCQUFJLFdBQVcsS0FBSyxvQkFBb0IsS0FBSyxDQUFDLE1BQU0sSUFBSSxDQUFDO0FBQ3pELGdCQUFJLGVBQWUsU0FBUyxLQUFJO0FBQ2hDLGdCQUFJLFFBQVEsS0FBSyxVQUFVLFVBQVUsU0FBVSxTQUFTO0FBQ3RELHFCQUFPLFFBQVEsWUFBWSxLQUFJLE1BQU87QUFBQSxZQUM5QyxDQUFPO0FBR0QsZ0JBQUksQ0FBQyxPQUFPO0FBQ1YseUJBQVcsVUFBVSxVQUFVLFVBQVUsWUFBWSxHQUFHLElBQUksQ0FBQztBQUc3RCxrQkFBSSxVQUFVLFFBQVEsSUFBSSxHQUFHO0FBQzNCLDJCQUFXLFVBQVUsVUFBVSxVQUFVLFFBQVEsR0FBRyxJQUFJLENBQUM7QUFBQSxjQUduRSxXQUFtQixVQUFVLFVBQVUsT0FBTyxHQUFHLFVBQVUsUUFBUSxHQUFHLENBQUMsQ0FBQyxJQUFJLEdBQUc7QUFDckUsMkJBQVc7QUFBQSxjQUNyQjtBQUFBLFlBQ0E7QUFBQSxVQUNBLFdBQWUsU0FBUyxTQUFTLE9BQU8sU0FBUyxTQUFTLElBQUk7QUFDeEQsZ0JBQUksUUFBUSxJQUFJLHFCQUFxQixJQUFJO0FBRXpDLGdCQUFJLE1BQU0sV0FBVyxHQUFHO0FBQ3RCLHlCQUFXLEtBQUssY0FBYyxNQUFNLENBQUMsQ0FBQztBQUFBLFlBQzlDO0FBQUEsVUFDQTtBQUVJLHFCQUFXLFNBQVMsT0FBTyxRQUFRLEtBQUssUUFBUSxXQUFXLEdBQUc7QUFLOUQsY0FBSSxvQkFBb0IsVUFBVSxRQUFRO0FBQzFDLGNBQ0UscUJBQXFCLE1BQ3BCLENBQUMsa0NBQ0EscUJBQ0UsVUFBVSxVQUFVLFFBQVEsa0JBQWtCLEVBQUUsQ0FBQyxJQUFJLElBQ3pEO0FBQ0EsdUJBQVc7QUFBQSxVQUNqQjtBQUVJLGlCQUFPO0FBQUEsUUFDWDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBUUUsZ0JBQWdCO0FBQ2QsY0FBSSxNQUFNLEtBQUs7QUFHZixlQUFLLGFBQWEsS0FBSyxvQkFBb0IsS0FBSyxDQUFDLE9BQU8sQ0FBQyxDQUFDO0FBRTFELGNBQUksSUFBSSxNQUFNO0FBQ1osaUJBQUssWUFBWSxJQUFJLElBQUk7QUFBQSxVQUMvQjtBQUVJLGVBQUssaUJBQWlCLEtBQUssb0JBQW9CLEtBQUssQ0FBQyxNQUFNLENBQUMsR0FBRyxNQUFNO0FBQUEsUUFDekU7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFPRSxVQUFVLE1BQU07QUFDZCxjQUFJRixRQUFPO0FBQ1gsaUJBQ0VBLFNBQ0FBLE1BQUssWUFBWSxLQUFLLGdCQUN0QixLQUFLLFFBQVEsV0FBVyxLQUFLQSxNQUFLLFdBQVcsR0FDN0M7QUFDQSxZQUFBQSxRQUFPQSxNQUFLO0FBQUEsVUFDbEI7QUFDSSxpQkFBT0E7QUFBQSxRQUNYO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVNFLFlBQVksTUFBTTtBQUNoQixlQUFLLGFBQWEsS0FBSyxvQkFBb0IsTUFBTSxDQUFDLElBQUksQ0FBQyxHQUFHLFNBQVUsSUFBSTtBQUN0RSxnQkFBSUEsUUFBTyxHQUFHO0FBSWQsZ0JBQUksV0FBVztBQUtmLG9CQUFRQSxRQUFPLEtBQUssVUFBVUEsS0FBSSxNQUFNQSxNQUFLLFdBQVcsTUFBTTtBQUM1RCx5QkFBVztBQUNYLGtCQUFJLFlBQVlBLE1BQUs7QUFDckIsY0FBQUEsTUFBSyxPQUFNO0FBQ1gsY0FBQUEsUUFBTztBQUFBLFlBQ2Y7QUFLTSxnQkFBSSxVQUFVO0FBQ1osa0JBQUksSUFBSSxLQUFLLEtBQUssY0FBYyxHQUFHO0FBQ25DLGlCQUFHLFdBQVcsYUFBYSxHQUFHLEVBQUU7QUFFaEMsY0FBQUEsUUFBTyxFQUFFO0FBQ1QscUJBQU9BLE9BQU07QUFFWCxvQkFBSUEsTUFBSyxXQUFXLE1BQU07QUFDeEIsc0JBQUksV0FBVyxLQUFLLFVBQVVBLE1BQUssV0FBVztBQUM5QyxzQkFBSSxZQUFZLFNBQVMsV0FBVyxNQUFNO0FBQ3hDO0FBQUEsa0JBQ2Q7QUFBQSxnQkFDQTtBQUVVLG9CQUFJLENBQUMsS0FBSyxtQkFBbUJBLEtBQUksR0FBRztBQUNsQztBQUFBLGdCQUNaO0FBR1Usb0JBQUksVUFBVUEsTUFBSztBQUNuQixrQkFBRSxZQUFZQSxLQUFJO0FBQ2xCLGdCQUFBQSxRQUFPO0FBQUEsY0FDakI7QUFFUSxxQkFBTyxFQUFFLGFBQWEsS0FBSyxjQUFjLEVBQUUsU0FBUyxHQUFHO0FBQ3JELGtCQUFFLFVBQVUsT0FBTTtBQUFBLGNBQzVCO0FBRVEsa0JBQUksRUFBRSxXQUFXLFlBQVksS0FBSztBQUNoQyxxQkFBSyxZQUFZLEVBQUUsWUFBWSxLQUFLO0FBQUEsY0FDOUM7QUFBQSxZQUNBO0FBQUEsVUFDQSxDQUFLO0FBQUEsUUFDTDtBQUFBLFFBRUUsWUFBWSxNQUFNLEtBQUs7QUFDckIsZUFBSyxJQUFJLGVBQWUsTUFBTSxHQUFHO0FBQ2pDLGNBQUksS0FBSyxpQkFBaUI7QUFDeEIsaUJBQUssWUFBWSxJQUFJLFlBQVc7QUFDaEMsaUJBQUssVUFBVSxJQUFJLFlBQVc7QUFDOUIsbUJBQU87QUFBQSxVQUNiO0FBRUksY0FBSSxjQUFjLEtBQUssY0FBYyxjQUFjLEdBQUc7QUFDdEQsaUJBQU8sS0FBSyxZQUFZO0FBQ3RCLHdCQUFZLFlBQVksS0FBSyxVQUFVO0FBQUEsVUFDN0M7QUFDSSxlQUFLLFdBQVcsYUFBYSxhQUFhLElBQUk7QUFDOUMsY0FBSSxLQUFLLGFBQWE7QUFDcEIsd0JBQVksY0FBYyxLQUFLO0FBQUEsVUFDckM7QUFFSSxtQkFBUyxJQUFJLEdBQUcsSUFBSSxLQUFLLFdBQVcsUUFBUSxLQUFLO0FBQy9DLHdCQUFZLGlCQUFpQixLQUFLLFdBQVcsQ0FBQyxFQUFFLFdBQVc7QUFBQSxVQUNqRTtBQUNJLGlCQUFPO0FBQUEsUUFDWDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFTRSxhQUFhLGdCQUFnQjtBQUMzQixlQUFLLGFBQWEsY0FBYztBQUtoQyxlQUFLLGdCQUFnQixjQUFjO0FBRW5DLGVBQUssZUFBZSxjQUFjO0FBR2xDLGVBQUssb0JBQW9CLGdCQUFnQixNQUFNO0FBQy9DLGVBQUssb0JBQW9CLGdCQUFnQixVQUFVO0FBQ25ELGVBQUssT0FBTyxnQkFBZ0IsUUFBUTtBQUNwQyxlQUFLLE9BQU8sZ0JBQWdCLE9BQU87QUFDbkMsZUFBSyxPQUFPLGdCQUFnQixRQUFRO0FBQ3BDLGVBQUssT0FBTyxnQkFBZ0IsTUFBTTtBQUNsQyxlQUFLLE9BQU8sZ0JBQWdCLE9BQU87QUFLbkMsY0FBSSx3QkFBd0IsS0FBSztBQUVqQyxlQUFLLGFBQWEsZUFBZSxVQUFVLFNBQVUsY0FBYztBQUNqRSxpQkFBSyxtQkFBbUIsY0FBYyxTQUFVLE1BQU0sYUFBYTtBQUNqRSxxQkFDRSxLQUFLLFFBQVEsY0FBYyxLQUFLLFdBQVcsS0FDM0MsS0FBSyxZQUFZLFNBQVM7QUFBQSxZQUVwQyxDQUFPO0FBQUEsVUFDUCxDQUFLO0FBRUQsZUFBSyxPQUFPLGdCQUFnQixRQUFRO0FBQ3BDLGVBQUssT0FBTyxnQkFBZ0IsT0FBTztBQUNuQyxlQUFLLE9BQU8sZ0JBQWdCLFVBQVU7QUFDdEMsZUFBSyxPQUFPLGdCQUFnQixRQUFRO0FBQ3BDLGVBQUssT0FBTyxnQkFBZ0IsUUFBUTtBQUNwQyxlQUFLLGNBQWMsY0FBYztBQUlqQyxlQUFLLG9CQUFvQixnQkFBZ0IsT0FBTztBQUNoRCxlQUFLLG9CQUFvQixnQkFBZ0IsSUFBSTtBQUM3QyxlQUFLLG9CQUFvQixnQkFBZ0IsS0FBSztBQUc5QyxlQUFLO0FBQUEsWUFDSCxLQUFLLG9CQUFvQixnQkFBZ0IsQ0FBQyxJQUFJLENBQUM7QUFBQSxZQUMvQztBQUFBO0FBSUYsZUFBSztBQUFBLFlBQ0gsS0FBSyxvQkFBb0IsZ0JBQWdCLENBQUMsR0FBRyxDQUFDO0FBQUEsWUFDOUMsU0FBVSxXQUFXO0FBR25CLGtCQUFJLHNCQUFzQixLQUFLLG9CQUFvQixXQUFXO0FBQUEsZ0JBQzVEO0FBQUEsZ0JBQ0E7QUFBQSxnQkFDQTtBQUFBLGdCQUNBO0FBQUEsZUFDRCxFQUFFO0FBQ0gscUJBQ0Usd0JBQXdCLEtBQUssQ0FBQyxLQUFLLGNBQWMsV0FBVyxLQUFLO0FBQUEsWUFFM0U7QUFBQTtBQUdJLGVBQUs7QUFBQSxZQUNILEtBQUssb0JBQW9CLGdCQUFnQixDQUFDLElBQUksQ0FBQztBQUFBLFlBQy9DLFNBQVUsSUFBSTtBQUNaLGtCQUFJQSxRQUFPLEtBQUssVUFBVSxHQUFHLFdBQVc7QUFDeEMsa0JBQUlBLFNBQVFBLE1BQUssV0FBVyxLQUFLO0FBQy9CLG1CQUFHLE9BQU07QUFBQSxjQUNuQjtBQUFBLFlBQ0E7QUFBQTtBQUlJLGVBQUs7QUFBQSxZQUNILEtBQUssb0JBQW9CLGdCQUFnQixDQUFDLE9BQU8sQ0FBQztBQUFBLFlBQ2xELFNBQVUsT0FBTztBQUNmLGtCQUFJLFFBQVEsS0FBSywyQkFBMkIsT0FBTyxPQUFPLElBQ3RELE1BQU0sb0JBQ047QUFDSixrQkFBSSxLQUFLLDJCQUEyQixPQUFPLElBQUksR0FBRztBQUNoRCxvQkFBSSxNQUFNLE1BQU07QUFDaEIsb0JBQUksS0FBSywyQkFBMkIsS0FBSyxJQUFJLEdBQUc7QUFDOUMsc0JBQUksT0FBTyxJQUFJO0FBQ2YseUJBQU8sS0FBSztBQUFBLG9CQUNWO0FBQUEsb0JBQ0EsS0FBSyxXQUFXLEtBQUssWUFBWSxLQUFLLGtCQUFrQixJQUNwRCxNQUNBO0FBQUE7QUFFTix3QkFBTSxXQUFXLGFBQWEsTUFBTSxLQUFLO0FBQUEsZ0JBQ3JEO0FBQUEsY0FDQTtBQUFBLFlBQ0E7QUFBQTtRQUVBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVNFLGdCQUFnQixNQUFNO0FBQ3BCLGVBQUssY0FBYyxFQUFFLGNBQWMsRUFBQztBQUVwQyxrQkFBUSxLQUFLLFNBQU87QUFBQSxZQUNsQixLQUFLO0FBQ0gsbUJBQUssWUFBWSxnQkFBZ0I7QUFDakM7QUFBQSxZQUVGLEtBQUs7QUFBQSxZQUNMLEtBQUs7QUFBQSxZQUNMLEtBQUs7QUFDSCxtQkFBSyxZQUFZLGdCQUFnQjtBQUNqQztBQUFBLFlBRUYsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUFBLFlBQ0wsS0FBSztBQUNILG1CQUFLLFlBQVksZ0JBQWdCO0FBQ2pDO0FBQUEsWUFFRixLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQUEsWUFDTCxLQUFLO0FBQ0gsbUJBQUssWUFBWSxnQkFBZ0I7QUFDakM7QUFBQSxVQUNSO0FBRUksZUFBSyxZQUFZLGdCQUFnQixLQUFLLGdCQUFnQixJQUFJO0FBQUEsUUFDOUQ7QUFBQSxRQUVFLGtCQUFrQixNQUFNO0FBQ3RCLGNBQUksV0FBVyxLQUFLLGFBQWEsTUFBTSxJQUFJO0FBQzNDLGVBQUssT0FBTTtBQUNYLGlCQUFPO0FBQUEsUUFDWDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQWFFLGFBQWEsTUFBTSxtQkFBbUI7QUFFcEMsY0FBSSxDQUFDLHFCQUFxQixLQUFLLG1CQUFtQjtBQUNoRCxtQkFBTyxLQUFLO0FBQUEsVUFDbEI7QUFFSSxjQUFJLEtBQUssb0JBQW9CO0FBQzNCLG1CQUFPLEtBQUs7QUFBQSxVQUNsQjtBQUlJLGFBQUc7QUFDRCxtQkFBTyxLQUFLO0FBQUEsVUFDbEIsU0FBYSxRQUFRLENBQUMsS0FBSztBQUN2QixpQkFBTyxRQUFRLEtBQUs7QUFBQSxRQUN4QjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFNRSxnQkFBZ0IsT0FBTyxPQUFPO0FBQzVCLGNBQUksVUFBVSxNQUNYLFlBQVcsRUFDWCxNQUFNLEtBQUssUUFBUSxRQUFRLEVBQzNCLE9BQU8sT0FBTztBQUNqQixjQUFJLFVBQVUsTUFDWCxZQUFXLEVBQ1gsTUFBTSxLQUFLLFFBQVEsUUFBUSxFQUMzQixPQUFPLE9BQU87QUFDakIsY0FBSSxDQUFDLFFBQVEsVUFBVSxDQUFDLFFBQVEsUUFBUTtBQUN0QyxtQkFBTztBQUFBLFVBQ2I7QUFDSSxjQUFJLGNBQWMsUUFBUSxPQUFPLFdBQVMsQ0FBQyxRQUFRLFNBQVMsS0FBSyxDQUFDO0FBQ2xFLGNBQUksWUFBWSxZQUFZLEtBQUssR0FBRyxFQUFFLFNBQVMsUUFBUSxLQUFLLEdBQUcsRUFBRTtBQUNqRSxpQkFBTyxJQUFJO0FBQUEsUUFDZjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFTRSxlQUFlLE1BQU0sYUFBYTtBQUNoQyxjQUFJLE1BQU0sS0FBSyxhQUFhLEtBQUs7QUFDakMsY0FBSSxXQUFXLEtBQUssYUFBYSxVQUFVO0FBQzNDLGNBQUksZUFBZSxLQUFLLFlBQVksS0FBSSxFQUFHO0FBRTNDLGtCQUNHLFFBQVEsWUFDTixZQUFZLFNBQVMsU0FBUyxRQUFRLEtBQ3ZDLEtBQUssUUFBUSxPQUFPLEtBQUssV0FBVyxNQUN0QyxDQUFDLENBQUMsZ0JBQ0YsZUFBZTtBQUFBLFFBRXJCO0FBQUEsUUFFRSxrQkFBa0IsTUFBTSxVQUFVO0FBQ2hDLHFCQUFXLFlBQVk7QUFDdkIsY0FBSSxJQUFJLEdBQ04sWUFBWSxDQUFBO0FBQ2QsaUJBQU8sS0FBSyxZQUFZO0FBQ3RCLHNCQUFVLEtBQUssS0FBSyxVQUFVO0FBQzlCLGdCQUFJLFlBQVksRUFBRSxNQUFNLFVBQVU7QUFDaEM7QUFBQSxZQUNSO0FBQ00sbUJBQU8sS0FBSztBQUFBLFVBQ2xCO0FBQ0ksaUJBQU87QUFBQSxRQUNYO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBVUUsYUFBYSxNQUFNO0FBQ2pCLGVBQUssSUFBSSx1QkFBdUI7QUFDaEMsY0FBSSxNQUFNLEtBQUs7QUFDZixjQUFJLFdBQVcsU0FBUztBQUN4QixpQkFBTyxPQUFPLE9BQU8sS0FBSyxLQUFLO0FBRy9CLGNBQUksQ0FBQyxNQUFNO0FBQ1QsaUJBQUssSUFBSSxtQ0FBbUM7QUFDNUMsbUJBQU87QUFBQSxVQUNiO0FBRUksY0FBSSxnQkFBZ0IsS0FBSztBQUV6QixpQkFBTyxNQUFNO0FBQ1gsaUJBQUssSUFBSSwyQkFBMkI7QUFDcEMsZ0JBQUksMEJBQTBCLEtBQUs7QUFBQSxjQUNqQyxLQUFLO0FBQUE7QUFNUCxnQkFBSSxrQkFBa0IsQ0FBQTtBQUN0QixnQkFBSSxPQUFPLEtBQUssS0FBSztBQUVyQixnQkFBSSwwQkFBMEI7QUFFOUIsbUJBQU8sTUFBTTtBQUNYLGtCQUFJLEtBQUssWUFBWSxRQUFRO0FBQzNCLHFCQUFLLGVBQWUsS0FBSyxhQUFhLE1BQU07QUFBQSxjQUN0RDtBQUVRLGtCQUFJLGNBQWMsS0FBSyxZQUFZLE1BQU0sS0FBSztBQUU5QyxrQkFBSSxDQUFDLEtBQUssbUJBQW1CLElBQUksR0FBRztBQUNsQyxxQkFBSyxJQUFJLDRCQUE0QixXQUFXO0FBQ2hELHVCQUFPLEtBQUssa0JBQWtCLElBQUk7QUFDbEM7QUFBQSxjQUNWO0FBR1Esa0JBQ0UsS0FBSyxhQUFhLFlBQVksS0FBSyxVQUNuQyxLQUFLLGFBQWEsTUFBTSxLQUFLLFVBQzdCO0FBQ0EsdUJBQU8sS0FBSyxrQkFBa0IsSUFBSTtBQUNsQztBQUFBLGNBQ1Y7QUFHUSxrQkFDRSxDQUFDLEtBQUssa0JBQ04sQ0FBQyxLQUFLLFVBQVUsVUFDaEIsS0FBSyxlQUFlLE1BQU0sV0FBVyxHQUNyQztBQUVBLG9CQUFJLHdCQUF3QixLQUFLLGFBQWEsTUFBTSxJQUFJO0FBQ3hELG9CQUFJQSxRQUFPLEtBQUssYUFBYSxJQUFJO0FBQ2pDLG9CQUFJLG1CQUFtQjtBQUN2Qix1QkFBT0EsU0FBUUEsU0FBUSx1QkFBdUI7QUFDNUMsc0JBQUksV0FBV0EsTUFBSyxhQUFhLFVBQVU7QUFDM0Msc0JBQUksWUFBWSxTQUFTLFNBQVMsTUFBTSxHQUFHO0FBQ3pDLHVDQUFtQkE7QUFDbkI7QUFBQSxrQkFDZCxPQUFtQjtBQUNMLG9CQUFBQSxRQUFPLEtBQUssYUFBYUEsS0FBSTtBQUFBLGtCQUMzQztBQUFBLGdCQUNBO0FBQ1UscUJBQUssa0JBQWtCLG9CQUFvQixNQUFNLFlBQVksS0FBSTtBQUNqRSx1QkFBTyxLQUFLLGtCQUFrQixJQUFJO0FBQ2xDO0FBQUEsY0FDVjtBQUVRLGtCQUFJLDJCQUEyQixLQUFLLHVCQUF1QixJQUFJLEdBQUc7QUFDaEUscUJBQUs7QUFBQSxrQkFDSDtBQUFBLGtCQUNBLEtBQUssWUFBWSxLQUFJO0FBQUEsa0JBQ3JCLEtBQUssY0FBYyxLQUFJO0FBQUE7QUFFekIsMENBQTBCO0FBQzFCLHVCQUFPLEtBQUssa0JBQWtCLElBQUk7QUFDbEM7QUFBQSxjQUNWO0FBR1Esa0JBQUkseUJBQXlCO0FBQzNCLG9CQUNFLEtBQUssUUFBUSxtQkFBbUIsS0FBSyxXQUFXLEtBQ2hELENBQUMsS0FBSyxRQUFRLHFCQUFxQixLQUFLLFdBQVcsS0FDbkQsQ0FBQyxLQUFLLGdCQUFnQixNQUFNLE9BQU8sS0FDbkMsQ0FBQyxLQUFLLGdCQUFnQixNQUFNLE1BQU0sS0FDbEMsS0FBSyxZQUFZLFVBQ2pCLEtBQUssWUFBWSxLQUNqQjtBQUNBLHVCQUFLLElBQUksbUNBQW1DLFdBQVc7QUFDdkQseUJBQU8sS0FBSyxrQkFBa0IsSUFBSTtBQUNsQztBQUFBLGdCQUNaO0FBRVUsb0JBQUksS0FBSyxlQUFlLFNBQVMsS0FBSyxhQUFhLE1BQU0sQ0FBQyxHQUFHO0FBQzNELHVCQUFLO0FBQUEsb0JBQ0gsZ0NBQ0UsS0FBSyxhQUFhLE1BQU0sSUFDeEIsUUFDQTtBQUFBO0FBRUoseUJBQU8sS0FBSyxrQkFBa0IsSUFBSTtBQUNsQztBQUFBLGdCQUNaO0FBQUEsY0FDQTtBQUdRLG1CQUNHLEtBQUssWUFBWSxTQUNoQixLQUFLLFlBQVksYUFDakIsS0FBSyxZQUFZLFlBQ2pCLEtBQUssWUFBWSxRQUNqQixLQUFLLFlBQVksUUFDakIsS0FBSyxZQUFZLFFBQ2pCLEtBQUssWUFBWSxRQUNqQixLQUFLLFlBQVksUUFDakIsS0FBSyxZQUFZLFNBQ25CLEtBQUsseUJBQXlCLElBQUksR0FDbEM7QUFDQSx1QkFBTyxLQUFLLGtCQUFrQixJQUFJO0FBQ2xDO0FBQUEsY0FDVjtBQUVRLGtCQUFJLEtBQUssc0JBQXNCLFNBQVMsS0FBSyxPQUFPLEdBQUc7QUFDckQsZ0NBQWdCLEtBQUssSUFBSTtBQUFBLGNBQ25DO0FBR1Esa0JBQUksS0FBSyxZQUFZLE9BQU87QUFFMUIsb0JBQUksSUFBSTtBQUNSLG9CQUFJLFlBQVksS0FBSztBQUNyQix1QkFBTyxXQUFXO0FBQ2hCLHNCQUFJLGNBQWMsVUFBVTtBQUM1QixzQkFBSSxLQUFLLG1CQUFtQixTQUFTLEdBQUc7QUFDdEMsd0JBQUksTUFBTSxNQUFNO0FBQ2Qsd0JBQUUsWUFBWSxTQUFTO0FBQUEsb0JBQ3ZDLFdBQXlCLENBQUMsS0FBSyxjQUFjLFNBQVMsR0FBRztBQUN6QywwQkFBSSxJQUFJLGNBQWMsR0FBRztBQUN6QiwyQkFBSyxhQUFhLEdBQUcsU0FBUztBQUM5Qix3QkFBRSxZQUFZLFNBQVM7QUFBQSxvQkFDdkM7QUFBQSxrQkFDQSxXQUF1QixNQUFNLE1BQU07QUFDckIsMkJBQU8sRUFBRSxhQUFhLEtBQUssY0FBYyxFQUFFLFNBQVMsR0FBRztBQUNyRCx3QkFBRSxVQUFVLE9BQU07QUFBQSxvQkFDbEM7QUFDYyx3QkFBSTtBQUFBLGtCQUNsQjtBQUNZLDhCQUFZO0FBQUEsZ0JBQ3hCO0FBTVUsb0JBQ0UsS0FBSywyQkFBMkIsTUFBTSxHQUFHLEtBQ3pDLEtBQUssZ0JBQWdCLElBQUksSUFBSSxNQUM3QjtBQUNBLHNCQUFJLFVBQVUsS0FBSyxTQUFTLENBQUM7QUFDN0IsdUJBQUssV0FBVyxhQUFhLFNBQVMsSUFBSTtBQUMxQyx5QkFBTztBQUNQLGtDQUFnQixLQUFLLElBQUk7QUFBQSxnQkFDckMsV0FBcUIsQ0FBQyxLQUFLLHNCQUFzQixJQUFJLEdBQUc7QUFDNUMseUJBQU8sS0FBSyxZQUFZLE1BQU0sR0FBRztBQUNqQyxrQ0FBZ0IsS0FBSyxJQUFJO0FBQUEsZ0JBQ3JDO0FBQUEsY0FDQTtBQUNRLHFCQUFPLEtBQUssYUFBYSxJQUFJO0FBQUEsWUFDckM7QUFRTSxnQkFBSSxhQUFhLENBQUE7QUFDakIsaUJBQUssYUFBYSxpQkFBaUIsU0FBVSxnQkFBZ0I7QUFDM0Qsa0JBQ0UsQ0FBQyxlQUFlLGNBQ2hCLE9BQU8sZUFBZSxXQUFXLFlBQVksYUFDN0M7QUFDQTtBQUFBLGNBQ1Y7QUFHUSxrQkFBSSxZQUFZLEtBQUssY0FBYyxjQUFjO0FBQ2pELGtCQUFJLFVBQVUsU0FBUyxJQUFJO0FBQ3pCO0FBQUEsY0FDVjtBQUdRLGtCQUFJRyxhQUFZLEtBQUssa0JBQWtCLGdCQUFnQixDQUFDO0FBQ3hELGtCQUFJQSxXQUFVLFdBQVcsR0FBRztBQUMxQjtBQUFBLGNBQ1Y7QUFFUSxrQkFBSSxlQUFlO0FBR25CLDhCQUFnQjtBQUdoQiw4QkFBZ0IsVUFBVSxNQUFNLEtBQUssUUFBUSxNQUFNLEVBQUU7QUFHckQsOEJBQWdCLEtBQUssSUFBSSxLQUFLLE1BQU0sVUFBVSxTQUFTLEdBQUcsR0FBRyxDQUFDO0FBRzlELG1CQUFLLGFBQWFBLFlBQVcsU0FBVSxVQUFVLE9BQU87QUFDdEQsb0JBQ0UsQ0FBQyxTQUFTLFdBQ1YsQ0FBQyxTQUFTLGNBQ1YsT0FBTyxTQUFTLFdBQVcsWUFBWSxhQUN2QztBQUNBO0FBQUEsZ0JBQ1o7QUFFVSxvQkFBSSxPQUFPLFNBQVMsZ0JBQWdCLGFBQWE7QUFDL0MsdUJBQUssZ0JBQWdCLFFBQVE7QUFDN0IsNkJBQVcsS0FBSyxRQUFRO0FBQUEsZ0JBQ3BDO0FBTVUsb0JBQUksVUFBVSxHQUFHO0FBQ2Ysc0JBQUksZUFBZTtBQUFBLGdCQUMvQixXQUFxQixVQUFVLEdBQUc7QUFDdEIsaUNBQWU7QUFBQSxnQkFDM0IsT0FBaUI7QUFDTCxpQ0FBZSxRQUFRO0FBQUEsZ0JBQ25DO0FBQ1UseUJBQVMsWUFBWSxnQkFBZ0IsZUFBZTtBQUFBLGNBQzlELENBQVM7QUFBQSxZQUNULENBQU87QUFJRCxnQkFBSSxnQkFBZ0IsQ0FBQTtBQUNwQixxQkFBUyxJQUFJLEdBQUcsS0FBSyxXQUFXLFFBQVEsSUFBSSxJQUFJLEtBQUssR0FBRztBQUN0RCxrQkFBSSxZQUFZLFdBQVcsQ0FBQztBQUs1QixrQkFBSSxpQkFDRixVQUFVLFlBQVksZ0JBQ3JCLElBQUksS0FBSyxnQkFBZ0IsU0FBUztBQUNyQyx3QkFBVSxZQUFZLGVBQWU7QUFFckMsbUJBQUssSUFBSSxjQUFjLFdBQVcsZ0JBQWdCLGNBQWM7QUFFaEUsdUJBQVMsSUFBSSxHQUFHLElBQUksS0FBSyxrQkFBa0IsS0FBSztBQUM5QyxvQkFBSSxnQkFBZ0IsY0FBYyxDQUFDO0FBRW5DLG9CQUNFLENBQUMsaUJBQ0QsaUJBQWlCLGNBQWMsWUFBWSxjQUMzQztBQUNBLGdDQUFjLE9BQU8sR0FBRyxHQUFHLFNBQVM7QUFDcEMsc0JBQUksY0FBYyxTQUFTLEtBQUssa0JBQWtCO0FBQ2hELGtDQUFjLElBQUc7QUFBQSxrQkFDL0I7QUFDWTtBQUFBLGdCQUNaO0FBQUEsY0FDQTtBQUFBLFlBQ0E7QUFFTSxnQkFBSSxlQUFlLGNBQWMsQ0FBQyxLQUFLO0FBQ3ZDLGdCQUFJLDZCQUE2QjtBQUNqQyxnQkFBSTtBQUlKLGdCQUFJLGlCQUFpQixRQUFRLGFBQWEsWUFBWSxRQUFRO0FBRTVELDZCQUFlLElBQUksY0FBYyxLQUFLO0FBQ3RDLDJDQUE2QjtBQUc3QixxQkFBTyxLQUFLLFlBQVk7QUFDdEIscUJBQUssSUFBSSxxQkFBcUIsS0FBSyxVQUFVO0FBQzdDLDZCQUFhLFlBQVksS0FBSyxVQUFVO0FBQUEsY0FDbEQ7QUFFUSxtQkFBSyxZQUFZLFlBQVk7QUFFN0IsbUJBQUssZ0JBQWdCLFlBQVk7QUFBQSxZQUN6QyxXQUFpQixjQUFjO0FBR3ZCLGtCQUFJLGdDQUFnQyxDQUFBO0FBQ3BDLHVCQUFTLElBQUksR0FBRyxJQUFJLGNBQWMsUUFBUSxLQUFLO0FBQzdDLG9CQUNFLGNBQWMsQ0FBQyxFQUFFLFlBQVksZUFDM0IsYUFBYSxZQUFZLGdCQUMzQixNQUNBO0FBQ0EsZ0RBQThCO0FBQUEsb0JBQzVCLEtBQUssa0JBQWtCLGNBQWMsQ0FBQyxDQUFDO0FBQUE7Z0JBRXJEO0FBQUEsY0FDQTtBQUNRLGtCQUFJLHdCQUF3QjtBQUM1QixrQkFBSSw4QkFBOEIsVUFBVSx1QkFBdUI7QUFDakUsdUNBQXVCLGFBQWE7QUFDcEMsdUJBQU8scUJBQXFCLFlBQVksUUFBUTtBQUM5QyxzQkFBSSw4QkFBOEI7QUFDbEMsMkJBQ00sZ0JBQWdCLEdBQ3BCLGdCQUFnQiw4QkFBOEIsVUFDOUMsOEJBQThCLHVCQUM5QixpQkFDQTtBQUNBLG1EQUErQjtBQUFBLHNCQUM3Qiw4QkFBOEIsYUFBYSxFQUFFO0FBQUEsd0JBQzNDO0FBQUEsc0JBQ2xCO0FBQUE7a0JBRUE7QUFDWSxzQkFBSSwrQkFBK0IsdUJBQXVCO0FBQ3hELG1DQUFlO0FBQ2Y7QUFBQSxrQkFDZDtBQUNZLHlDQUF1QixxQkFBcUI7QUFBQSxnQkFDeEQ7QUFBQSxjQUNBO0FBQ1Esa0JBQUksQ0FBQyxhQUFhLGFBQWE7QUFDN0IscUJBQUssZ0JBQWdCLFlBQVk7QUFBQSxjQUMzQztBQVNRLHFDQUF1QixhQUFhO0FBQ3BDLGtCQUFJLFlBQVksYUFBYSxZQUFZO0FBRXpDLGtCQUFJLGlCQUFpQixZQUFZO0FBQ2pDLHFCQUFPLHFCQUFxQixZQUFZLFFBQVE7QUFDOUMsb0JBQUksQ0FBQyxxQkFBcUIsYUFBYTtBQUNyQyx5Q0FBdUIscUJBQXFCO0FBQzVDO0FBQUEsZ0JBQ1o7QUFDVSxvQkFBSSxjQUFjLHFCQUFxQixZQUFZO0FBQ25ELG9CQUFJLGNBQWMsZ0JBQWdCO0FBQ2hDO0FBQUEsZ0JBQ1o7QUFDVSxvQkFBSSxjQUFjLFdBQVc7QUFFM0IsaUNBQWU7QUFDZjtBQUFBLGdCQUNaO0FBQ1UsNEJBQVkscUJBQXFCLFlBQVk7QUFDN0MsdUNBQXVCLHFCQUFxQjtBQUFBLGNBQ3REO0FBSVEscUNBQXVCLGFBQWE7QUFDcEMscUJBQ0UscUJBQXFCLFdBQVcsVUFDaEMscUJBQXFCLFNBQVMsVUFBVSxHQUN4QztBQUNBLCtCQUFlO0FBQ2YsdUNBQXVCLGFBQWE7QUFBQSxjQUM5QztBQUNRLGtCQUFJLENBQUMsYUFBYSxhQUFhO0FBQzdCLHFCQUFLLGdCQUFnQixZQUFZO0FBQUEsY0FDM0M7QUFBQSxZQUNBO0FBS00sZ0JBQUksaUJBQWlCLElBQUksY0FBYyxLQUFLO0FBQzVDLGdCQUFJLFVBQVU7QUFDWiw2QkFBZSxLQUFLO0FBQUEsWUFDNUI7QUFFTSxnQkFBSSx3QkFBd0IsS0FBSztBQUFBLGNBQy9CO0FBQUEsY0FDQSxhQUFhLFlBQVksZUFBZTtBQUFBO0FBRzFDLG1DQUF1QixhQUFhO0FBQ3BDLGdCQUFJLFdBQVcscUJBQXFCO0FBRXBDLHFCQUFTLElBQUksR0FBRyxLQUFLLFNBQVMsUUFBUSxJQUFJLElBQUksS0FBSztBQUNqRCxrQkFBSSxVQUFVLFNBQVMsQ0FBQztBQUN4QixrQkFBSSxTQUFTO0FBRWIsbUJBQUs7QUFBQSxnQkFDSDtBQUFBLGdCQUNBO0FBQUEsZ0JBQ0EsUUFBUSxjQUNKLGdCQUFnQixRQUFRLFlBQVksZUFDcEM7QUFBQTtBQUVOLG1CQUFLO0FBQUEsZ0JBQ0g7QUFBQSxnQkFDQSxRQUFRLGNBQWMsUUFBUSxZQUFZLGVBQWU7QUFBQTtBQUczRCxrQkFBSSxZQUFZLGNBQWM7QUFDNUIseUJBQVM7QUFBQSxjQUNuQixPQUFlO0FBQ0wsb0JBQUksZUFBZTtBQUduQixvQkFDRSxRQUFRLGNBQWMsYUFBYSxhQUNuQyxhQUFhLGNBQWMsSUFDM0I7QUFDQSxrQ0FBZ0IsYUFBYSxZQUFZLGVBQWU7QUFBQSxnQkFDcEU7QUFFVSxvQkFDRSxRQUFRLGVBQ1IsUUFBUSxZQUFZLGVBQWUsZ0JBQ2pDLHVCQUNGO0FBQ0EsMkJBQVM7QUFBQSxnQkFDckIsV0FBcUIsUUFBUSxhQUFhLEtBQUs7QUFDbkMsc0JBQUksY0FBYyxLQUFLLGdCQUFnQixPQUFPO0FBQzlDLHNCQUFJLGNBQWMsS0FBSyxjQUFjLE9BQU87QUFDNUMsc0JBQUksYUFBYSxZQUFZO0FBRTdCLHNCQUFJLGFBQWEsTUFBTSxjQUFjLE1BQU07QUFDekMsNkJBQVM7QUFBQSxrQkFDdkIsV0FDYyxhQUFhLE1BQ2IsYUFBYSxLQUNiLGdCQUFnQixLQUNoQixZQUFZLE9BQU8sU0FBUyxNQUFNLElBQ2xDO0FBQ0EsNkJBQVM7QUFBQSxrQkFDdkI7QUFBQSxnQkFDQTtBQUFBLGNBQ0E7QUFFUSxrQkFBSSxRQUFRO0FBQ1YscUJBQUssSUFBSSxtQkFBbUIsT0FBTztBQUVuQyxvQkFBSSxDQUFDLEtBQUssd0JBQXdCLFNBQVMsUUFBUSxRQUFRLEdBQUc7QUFHNUQsdUJBQUssSUFBSSxxQkFBcUIsU0FBUyxTQUFTO0FBRWhELDRCQUFVLEtBQUssWUFBWSxTQUFTLEtBQUs7QUFBQSxnQkFDckQ7QUFFVSwrQkFBZSxZQUFZLE9BQU87QUFHbEMsMkJBQVcscUJBQXFCO0FBS2hDLHFCQUFLO0FBQ0wsc0JBQU07QUFBQSxjQUNoQjtBQUFBLFlBQ0E7QUFFTSxnQkFBSSxLQUFLLFFBQVE7QUFDZixtQkFBSyxJQUFJLCtCQUErQixlQUFlLFNBQVM7QUFBQSxZQUN4RTtBQUVNLGlCQUFLLGFBQWEsY0FBYztBQUNoQyxnQkFBSSxLQUFLLFFBQVE7QUFDZixtQkFBSyxJQUFJLGdDQUFnQyxlQUFlLFNBQVM7QUFBQSxZQUN6RTtBQUVNLGdCQUFJLDRCQUE0QjtBQUs5QiwyQkFBYSxLQUFLO0FBQ2xCLDJCQUFhLFlBQVk7QUFBQSxZQUNqQyxPQUFhO0FBQ0wsa0JBQUksTUFBTSxJQUFJLGNBQWMsS0FBSztBQUNqQyxrQkFBSSxLQUFLO0FBQ1Qsa0JBQUksWUFBWTtBQUNoQixxQkFBTyxlQUFlLFlBQVk7QUFDaEMsb0JBQUksWUFBWSxlQUFlLFVBQVU7QUFBQSxjQUNuRDtBQUNRLDZCQUFlLFlBQVksR0FBRztBQUFBLFlBQ3RDO0FBRU0sZ0JBQUksS0FBSyxRQUFRO0FBQ2YsbUJBQUssSUFBSSxtQ0FBbUMsZUFBZSxTQUFTO0FBQUEsWUFDNUU7QUFFTSxnQkFBSSxrQkFBa0I7QUFPdEIsZ0JBQUksYUFBYSxLQUFLLGNBQWMsZ0JBQWdCLElBQUksRUFBRTtBQUMxRCxnQkFBSSxhQUFhLEtBQUssZ0JBQWdCO0FBQ3BDLGdDQUFrQjtBQUVsQixtQkFBSyxZQUFZO0FBRWpCLG1CQUFLLFVBQVUsS0FBSztBQUFBLGdCQUNsQjtBQUFBLGdCQUNBO0FBQUEsY0FDVixDQUFTO0FBRUQsa0JBQUksS0FBSyxjQUFjLEtBQUssb0JBQW9CLEdBQUc7QUFDakQscUJBQUssWUFBWSxLQUFLLG9CQUFvQjtBQUFBLGNBQ3BELFdBQW1CLEtBQUssY0FBYyxLQUFLLG1CQUFtQixHQUFHO0FBQ3ZELHFCQUFLLFlBQVksS0FBSyxtQkFBbUI7QUFBQSxjQUNuRCxXQUFtQixLQUFLLGNBQWMsS0FBSyx3QkFBd0IsR0FBRztBQUM1RCxxQkFBSyxZQUFZLEtBQUssd0JBQXdCO0FBQUEsY0FDeEQsT0FBZTtBQUVMLHFCQUFLLFVBQVUsS0FBSyxTQUFVLEdBQUcsR0FBRztBQUNsQyx5QkFBTyxFQUFFLGFBQWEsRUFBRTtBQUFBLGdCQUNwQyxDQUFXO0FBR0Qsb0JBQUksQ0FBQyxLQUFLLFVBQVUsQ0FBQyxFQUFFLFlBQVk7QUFDakMseUJBQU87QUFBQSxnQkFDbkI7QUFFVSxpQ0FBaUIsS0FBSyxVQUFVLENBQUMsRUFBRTtBQUNuQyxrQ0FBa0I7QUFBQSxjQUM1QjtBQUFBLFlBQ0E7QUFFTSxnQkFBSSxpQkFBaUI7QUFFbkIsa0JBQUksWUFBWSxDQUFDLHNCQUFzQixZQUFZLEVBQUU7QUFBQSxnQkFDbkQsS0FBSyxrQkFBa0Isb0JBQW9CO0FBQUE7QUFFN0MsbUJBQUssVUFBVSxXQUFXLFNBQVUsVUFBVTtBQUM1QyxvQkFBSSxDQUFDLFNBQVMsU0FBUztBQUNyQix5QkFBTztBQUFBLGdCQUNuQjtBQUNVLG9CQUFJLGFBQWEsU0FBUyxhQUFhLEtBQUs7QUFDNUMsb0JBQUksWUFBWTtBQUNkLHVCQUFLLGNBQWM7QUFDbkIseUJBQU87QUFBQSxnQkFDbkI7QUFDVSx1QkFBTztBQUFBLGNBQ2pCLENBQVM7QUFDRCxxQkFBTztBQUFBLFlBQ2Y7QUFBQSxVQUNBO0FBQUEsUUFDQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBUUUsc0JBQXNCLEtBQUs7QUFDekIsY0FBSSxDQUFDLEtBQUs7QUFDUixtQkFBTztBQUFBLFVBQ2I7QUFFSSxjQUFJLGdCQUFnQixLQUFLO0FBQ3pCLGlCQUFPLElBQ0osUUFBUSw0QkFBNEIsU0FBVSxHQUFHLEtBQUs7QUFDckQsbUJBQU8sY0FBYyxHQUFHO0FBQUEsVUFDaEMsQ0FBTyxFQUNBLFFBQVEsa0NBQWtDLFNBQVUsR0FBRyxLQUFLLFFBQVE7QUFDbkUsZ0JBQUksTUFBTSxTQUFTLE9BQU8sUUFBUSxNQUFNLEtBQUssRUFBRTtBQUcvQyxnQkFBSSxPQUFPLEtBQUssTUFBTSxXQUFhLE9BQU8sU0FBVSxPQUFPLE9BQVM7QUFDbEUsb0JBQU07QUFBQSxZQUNoQjtBQUVRLG1CQUFPLE9BQU8sY0FBYyxHQUFHO0FBQUEsVUFDdkMsQ0FBTztBQUFBLFFBQ1A7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFPRSxXQUFXLEtBQUs7QUFDZCxjQUFJLFVBQVUsS0FBSyxvQkFBb0IsS0FBSyxDQUFDLFFBQVEsQ0FBQztBQUV0RCxjQUFJO0FBRUosZUFBSyxhQUFhLFNBQVMsU0FBVSxlQUFlO0FBQ2xELGdCQUNFLENBQUMsWUFDRCxjQUFjLGFBQWEsTUFBTSxNQUFNLHVCQUN2QztBQUNBLGtCQUFJO0FBRUYsb0JBQUksVUFBVSxjQUFjLFlBQVk7QUFBQSxrQkFDdEM7QUFBQSxrQkFDQTtBQUFBO0FBRUYsb0JBQUksU0FBUyxLQUFLLE1BQU0sT0FBTztBQUUvQixvQkFBSSxNQUFNLFFBQVEsTUFBTSxHQUFHO0FBQ3pCLDJCQUFTLE9BQU8sS0FBSyxRQUFNO0FBQ3pCLDJCQUNFLEdBQUcsT0FBTyxLQUNWLEdBQUcsT0FBTyxFQUFFLE1BQU0sS0FBSyxRQUFRLGtCQUFrQjtBQUFBLGtCQUVqRSxDQUFhO0FBQ0Qsc0JBQUksQ0FBQyxRQUFRO0FBQ1g7QUFBQSxrQkFDZDtBQUFBLGdCQUNBO0FBRVUsb0JBQUksb0JBQW9CO0FBQ3hCLG9CQUFJLFVBQ0QsT0FBTyxPQUFPLFVBQVUsTUFBTSxZQUM3QixPQUFPLFVBQVUsRUFBRSxNQUFNLGlCQUFpQixLQUMzQyxPQUFPLE9BQU8sVUFBVSxNQUFNLFlBQzdCLE9BQU8sT0FBTyxVQUFVLEVBQUUsUUFBUSxLQUFLLFlBQ3ZDLE9BQU8sVUFBVSxFQUFFLFFBQVEsRUFBRSxNQUFNLGlCQUFpQjtBQUV4RCxvQkFBSSxDQUFDLFNBQVM7QUFDWjtBQUFBLGdCQUNaO0FBRVUsb0JBQUksQ0FBQyxPQUFPLE9BQU8sS0FBSyxNQUFNLFFBQVEsT0FBTyxRQUFRLENBQUMsR0FBRztBQUN2RCwyQkFBUyxPQUFPLFFBQVEsRUFBRSxLQUFLLFFBQU07QUFDbkMsNEJBQVEsR0FBRyxPQUFPLEtBQUssSUFBSSxNQUFNLEtBQUssUUFBUSxrQkFBa0I7QUFBQSxrQkFDOUUsQ0FBYTtBQUFBLGdCQUNiO0FBRVUsb0JBQ0UsQ0FBQyxVQUNELENBQUMsT0FBTyxPQUFPLEtBQ2YsQ0FBQyxPQUFPLE9BQU8sRUFBRSxNQUFNLEtBQUssUUFBUSxrQkFBa0IsR0FDdEQ7QUFDQTtBQUFBLGdCQUNaO0FBRVUsMkJBQVcsQ0FBQTtBQUVYLG9CQUNFLE9BQU8sT0FBTyxTQUFTLFlBQ3ZCLE9BQU8sT0FBTyxhQUFhLFlBQzNCLE9BQU8sU0FBUyxPQUFPLFVBQ3ZCO0FBS0Esc0JBQUksUUFBUSxLQUFLLGlCQUFnQjtBQUNqQyxzQkFBSSxjQUFjLEtBQUssZ0JBQWdCLE9BQU8sTUFBTSxLQUFLLElBQUk7QUFDN0Qsc0JBQUksa0JBQ0YsS0FBSyxnQkFBZ0IsT0FBTyxVQUFVLEtBQUssSUFBSTtBQUVqRCxzQkFBSSxtQkFBbUIsQ0FBQyxhQUFhO0FBQ25DLDZCQUFTLFFBQVEsT0FBTztBQUFBLGtCQUN0QyxPQUFtQjtBQUNMLDZCQUFTLFFBQVEsT0FBTztBQUFBLGtCQUN0QztBQUFBLGdCQUNBLFdBQXFCLE9BQU8sT0FBTyxTQUFTLFVBQVU7QUFDMUMsMkJBQVMsUUFBUSxPQUFPLEtBQUssS0FBSTtBQUFBLGdCQUM3QyxXQUFxQixPQUFPLE9BQU8sYUFBYSxVQUFVO0FBQzlDLDJCQUFTLFFBQVEsT0FBTyxTQUFTLEtBQUk7QUFBQSxnQkFDakQ7QUFDVSxvQkFBSSxPQUFPLFFBQVE7QUFDakIsc0JBQUksT0FBTyxPQUFPLE9BQU8sU0FBUyxVQUFVO0FBQzFDLDZCQUFTLFNBQVMsT0FBTyxPQUFPLEtBQUssS0FBSTtBQUFBLGtCQUN2RCxXQUNjLE1BQU0sUUFBUSxPQUFPLE1BQU0sS0FDM0IsT0FBTyxPQUFPLENBQUMsS0FDZixPQUFPLE9BQU8sT0FBTyxDQUFDLEVBQUUsU0FBUyxVQUNqQztBQUNBLDZCQUFTLFNBQVMsT0FBTyxPQUN0QixPQUFPLFNBQVUsUUFBUTtBQUN4Qiw2QkFBTyxVQUFVLE9BQU8sT0FBTyxTQUFTO0FBQUEsb0JBQzFELENBQWlCLEVBQ0EsSUFBSSxTQUFVLFFBQVE7QUFDckIsNkJBQU8sT0FBTyxLQUFLLEtBQUk7QUFBQSxvQkFDekMsQ0FBaUIsRUFDQSxLQUFLLElBQUk7QUFBQSxrQkFDMUI7QUFBQSxnQkFDQTtBQUNVLG9CQUFJLE9BQU8sT0FBTyxnQkFBZ0IsVUFBVTtBQUMxQywyQkFBUyxVQUFVLE9BQU8sWUFBWSxLQUFJO0FBQUEsZ0JBQ3REO0FBQ1Usb0JBQUksT0FBTyxhQUFhLE9BQU8sT0FBTyxVQUFVLFNBQVMsVUFBVTtBQUNqRSwyQkFBUyxXQUFXLE9BQU8sVUFBVSxLQUFLLEtBQUk7QUFBQSxnQkFDMUQ7QUFDVSxvQkFBSSxPQUFPLE9BQU8sa0JBQWtCLFVBQVU7QUFDNUMsMkJBQVMsZ0JBQWdCLE9BQU8sY0FBYyxLQUFJO0FBQUEsZ0JBQzlEO0FBQUEsY0FDQSxTQUFpQixLQUFLO0FBQ1oscUJBQUssSUFBSSxJQUFJLE9BQU87QUFBQSxjQUM5QjtBQUFBLFlBQ0E7QUFBQSxVQUNBLENBQUs7QUFDRCxpQkFBTyxXQUFXLFdBQVcsQ0FBQTtBQUFBLFFBQ2pDO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBVUUsb0JBQW9CLFFBQVE7QUFDMUIsY0FBSSxXQUFXLENBQUE7QUFDZixjQUFJLFNBQVMsQ0FBQTtBQUNiLGNBQUksZUFBZSxLQUFLLEtBQUsscUJBQXFCLE1BQU07QUFHeEQsY0FBSSxrQkFDRjtBQUdGLGNBQUksY0FDRjtBQUdGLGVBQUssYUFBYSxjQUFjLFNBQVUsU0FBUztBQUNqRCxnQkFBSSxjQUFjLFFBQVEsYUFBYSxNQUFNO0FBQzdDLGdCQUFJLGtCQUFrQixRQUFRLGFBQWEsVUFBVTtBQUNyRCxnQkFBSSxVQUFVLFFBQVEsYUFBYSxTQUFTO0FBQzVDLGdCQUFJLENBQUMsU0FBUztBQUNaO0FBQUEsWUFDUjtBQUNNLGdCQUFJLFVBQVU7QUFDZCxnQkFBSSxPQUFPO0FBRVgsZ0JBQUksaUJBQWlCO0FBQ25CLHdCQUFVLGdCQUFnQixNQUFNLGVBQWU7QUFDL0Msa0JBQUksU0FBUztBQUdYLHVCQUFPLFFBQVEsQ0FBQyxFQUFFLFlBQVcsRUFBRyxRQUFRLE9BQU8sRUFBRTtBQUVqRCx1QkFBTyxJQUFJLElBQUksUUFBUSxLQUFJO0FBQUEsY0FDckM7QUFBQSxZQUNBO0FBQ00sZ0JBQUksQ0FBQyxXQUFXLGVBQWUsWUFBWSxLQUFLLFdBQVcsR0FBRztBQUM1RCxxQkFBTztBQUNQLGtCQUFJLFNBQVM7QUFHWCx1QkFBTyxLQUFLLFlBQVcsRUFBRyxRQUFRLE9BQU8sRUFBRSxFQUFFLFFBQVEsT0FBTyxHQUFHO0FBQy9ELHVCQUFPLElBQUksSUFBSSxRQUFRLEtBQUk7QUFBQSxjQUNyQztBQUFBLFlBQ0E7QUFBQSxVQUNBLENBQUs7QUFHRCxtQkFBUyxRQUNQLE9BQU8sU0FDUCxPQUFPLFVBQVUsS0FDakIsT0FBTyxjQUFjLEtBQ3JCLE9BQU8sVUFBVSxLQUNqQixPQUFPLHFCQUFxQixLQUM1QixPQUFPLHFCQUFxQixLQUM1QixPQUFPLFNBQ1AsT0FBTyxlQUFlLEtBQ3RCLE9BQU8sZUFBZTtBQUV4QixjQUFJLENBQUMsU0FBUyxPQUFPO0FBQ25CLHFCQUFTLFFBQVEsS0FBSyxpQkFBZ0I7QUFBQSxVQUM1QztBQUVJLGdCQUFNLGdCQUNKLE9BQU8sT0FBTyxnQkFBZ0IsTUFBTSxZQUNwQyxDQUFDLEtBQUssT0FBTyxPQUFPLGdCQUFnQixDQUFDLElBQ2pDLE9BQU8sZ0JBQWdCLElBQ3ZCO0FBR04sbUJBQVMsU0FDUCxPQUFPLFVBQ1AsT0FBTyxZQUFZLEtBQ25CLE9BQU8sZ0JBQWdCLEtBQ3ZCLE9BQU8sVUFDUCxPQUFPLGdCQUFnQixLQUN2QjtBQUdGLG1CQUFTLFVBQ1AsT0FBTyxXQUNQLE9BQU8sZ0JBQWdCLEtBQ3ZCLE9BQU8sb0JBQW9CLEtBQzNCLE9BQU8sZ0JBQWdCLEtBQ3ZCLE9BQU8sMkJBQTJCLEtBQ2xDLE9BQU8sMkJBQTJCLEtBQ2xDLE9BQU8sZUFDUCxPQUFPLHFCQUFxQjtBQUc5QixtQkFBUyxXQUFXLE9BQU8sWUFBWSxPQUFPLGNBQWM7QUFHNUQsbUJBQVMsZ0JBQ1AsT0FBTyxpQkFDUCxPQUFPLHdCQUF3QixLQUMvQixPQUFPLGtCQUFrQixLQUN6QjtBQUlGLG1CQUFTLFFBQVEsS0FBSyxzQkFBc0IsU0FBUyxLQUFLO0FBQzFELG1CQUFTLFNBQVMsS0FBSyxzQkFBc0IsU0FBUyxNQUFNO0FBQzVELG1CQUFTLFVBQVUsS0FBSyxzQkFBc0IsU0FBUyxPQUFPO0FBQzlELG1CQUFTLFdBQVcsS0FBSyxzQkFBc0IsU0FBUyxRQUFRO0FBQ2hFLG1CQUFTLGdCQUFnQixLQUFLLHNCQUFzQixTQUFTLGFBQWE7QUFFMUUsaUJBQU87QUFBQSxRQUNYO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFRRSxlQUFlLE1BQU07QUFDbkIsaUJBQU8sTUFBTTtBQUNYLGdCQUFJLEtBQUssWUFBWSxPQUFPO0FBQzFCLHFCQUFPO0FBQUEsWUFDZjtBQUNNLGdCQUFJLEtBQUssU0FBUyxXQUFXLEtBQUssS0FBSyxZQUFZLEtBQUksTUFBTyxJQUFJO0FBQ2hFLHFCQUFPO0FBQUEsWUFDZjtBQUNNLG1CQUFPLEtBQUssU0FBUyxDQUFDO0FBQUEsVUFDNUI7QUFDSSxpQkFBTztBQUFBLFFBQ1g7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFVRSxzQkFBc0IsS0FBSztBQUd6QixjQUFJLE9BQU8sTUFBTSxLQUFLLElBQUkscUJBQXFCLEtBQUssQ0FBQztBQUNyRCxlQUFLLGFBQWEsTUFBTSxTQUFVLEtBQUs7QUFDckMscUJBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxXQUFXLFFBQVEsS0FBSztBQUM5QyxrQkFBSSxPQUFPLElBQUksV0FBVyxDQUFDO0FBQzNCLHNCQUFRLEtBQUssTUFBSTtBQUFBLGdCQUNmLEtBQUs7QUFBQSxnQkFDTCxLQUFLO0FBQUEsZ0JBQ0wsS0FBSztBQUFBLGdCQUNMLEtBQUs7QUFDSDtBQUFBLGNBQ1o7QUFFUSxrQkFBSSx5QkFBeUIsS0FBSyxLQUFLLEtBQUssR0FBRztBQUM3QztBQUFBLGNBQ1Y7QUFBQSxZQUNBO0FBRU0sZ0JBQUksT0FBTTtBQUFBLFVBQ2hCLENBQUs7QUFHRCxjQUFJLFlBQVksTUFBTSxLQUFLLElBQUkscUJBQXFCLFVBQVUsQ0FBQztBQUMvRCxlQUFLLGFBQWEsV0FBVyxTQUFVLFVBQVU7QUFFL0MsZ0JBQUksQ0FBQyxLQUFLLGVBQWUsUUFBUSxHQUFHO0FBQ2xDO0FBQUEsWUFDUjtBQUNNLGdCQUFJLE1BQU0sSUFBSSxjQUFjLEtBQUs7QUFNakMsZ0JBQUksWUFBWSxTQUFTO0FBS3pCLGdCQUFJLGNBQWMsU0FBUztBQUMzQixnQkFBSSxlQUFlLEtBQUssZUFBZSxXQUFXLEdBQUc7QUFDbkQsa0JBQUksVUFBVTtBQUNkLGtCQUFJLFFBQVEsWUFBWSxPQUFPO0FBQzdCLDBCQUFVLFlBQVkscUJBQXFCLEtBQUssRUFBRSxDQUFDO0FBQUEsY0FDN0Q7QUFFUSxrQkFBSSxTQUFTLElBQUkscUJBQXFCLEtBQUssRUFBRSxDQUFDO0FBQzlDLHVCQUFTLElBQUksR0FBRyxJQUFJLFFBQVEsV0FBVyxRQUFRLEtBQUs7QUFDbEQsb0JBQUksT0FBTyxRQUFRLFdBQVcsQ0FBQztBQUMvQixvQkFBSSxLQUFLLFVBQVUsSUFBSTtBQUNyQjtBQUFBLGdCQUNaO0FBRVUsb0JBQ0UsS0FBSyxTQUFTLFNBQ2QsS0FBSyxTQUFTLFlBQ2QseUJBQXlCLEtBQUssS0FBSyxLQUFLLEdBQ3hDO0FBQ0Esc0JBQUksT0FBTyxhQUFhLEtBQUssSUFBSSxNQUFNLEtBQUssT0FBTztBQUNqRDtBQUFBLGtCQUNkO0FBRVksc0JBQUksV0FBVyxLQUFLO0FBQ3BCLHNCQUFJLE9BQU8sYUFBYSxRQUFRLEdBQUc7QUFDakMsK0JBQVcsY0FBYztBQUFBLGtCQUN2QztBQUVZLHlCQUFPLGFBQWEsVUFBVSxLQUFLLEtBQUs7QUFBQSxnQkFDcEQ7QUFBQSxjQUNBO0FBRVEsdUJBQVMsV0FBVyxhQUFhLElBQUksbUJBQW1CLFdBQVc7QUFBQSxZQUMzRTtBQUFBLFVBQ0EsQ0FBSztBQUFBLFFBQ0w7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFPRSxlQUFlLEtBQUs7QUFDbEIsZUFBSyxhQUFhLEtBQUssb0JBQW9CLEtBQUssQ0FBQyxVQUFVLFVBQVUsQ0FBQyxDQUFDO0FBQUEsUUFDM0U7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFVRSwyQkFBMkIsU0FBUyxLQUFLO0FBRXZDLGNBQUksUUFBUSxTQUFTLFVBQVUsS0FBSyxRQUFRLFNBQVMsQ0FBQyxFQUFFLFlBQVksS0FBSztBQUN2RSxtQkFBTztBQUFBLFVBQ2I7QUFHSSxpQkFBTyxDQUFDLEtBQUssVUFBVSxRQUFRLFlBQVksU0FBVSxNQUFNO0FBQ3pELG1CQUNFLEtBQUssYUFBYSxLQUFLLGFBQ3ZCLEtBQUssUUFBUSxXQUFXLEtBQUssS0FBSyxXQUFXO0FBQUEsVUFFckQsQ0FBSztBQUFBLFFBQ0w7QUFBQSxRQUVFLHlCQUF5QixNQUFNO0FBQzdCLGlCQUNFLEtBQUssYUFBYSxLQUFLLGdCQUN2QixDQUFDLEtBQUssWUFBWSxLQUFJLEVBQUcsV0FDeEIsQ0FBQyxLQUFLLFNBQVMsVUFDZCxLQUFLLFNBQVMsVUFDWixLQUFLLHFCQUFxQixJQUFJLEVBQUUsU0FDOUIsS0FBSyxxQkFBcUIsSUFBSSxFQUFFO0FBQUEsUUFFNUM7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFPRSxzQkFBc0IsU0FBUztBQUM3QixpQkFBTyxLQUFLLFVBQVUsUUFBUSxZQUFZLFNBQVUsTUFBTTtBQUN4RCxtQkFDRSxLQUFLLGVBQWUsSUFBSSxLQUFLLE9BQU8sS0FDcEMsS0FBSyxzQkFBc0IsSUFBSTtBQUFBLFVBRXZDLENBQUs7QUFBQSxRQUNMO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQU1FLG1CQUFtQixNQUFNO0FBQ3ZCLGlCQUNFLEtBQUssYUFBYSxLQUFLLGFBQ3ZCLEtBQUssZUFBZSxTQUFTLEtBQUssT0FBTyxNQUN2QyxLQUFLLFlBQVksT0FDakIsS0FBSyxZQUFZLFNBQ2pCLEtBQUssWUFBWSxVQUNqQixLQUFLLFdBQVcsS0FBSyxZQUFZLEtBQUssa0JBQWtCO0FBQUEsUUFFaEU7QUFBQSxRQUVFLGNBQWMsTUFBTTtBQUNsQixpQkFDRyxLQUFLLGFBQWEsS0FBSyxhQUN0QixLQUFLLFlBQVksS0FBSSxFQUFHLFdBQVcsS0FDcEMsS0FBSyxhQUFhLEtBQUssZ0JBQWdCLEtBQUssWUFBWTtBQUFBLFFBRS9EO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBVUUsY0FBYyxHQUFHLGlCQUFpQjtBQUNoQyw0QkFDRSxPQUFPLG9CQUFvQixjQUFjLE9BQU87QUFDbEQsY0FBSSxjQUFjLEVBQUUsWUFBWSxLQUFJO0FBRXBDLGNBQUksaUJBQWlCO0FBQ25CLG1CQUFPLFlBQVksUUFBUSxLQUFLLFFBQVEsV0FBVyxHQUFHO0FBQUEsVUFDNUQ7QUFDSSxpQkFBTztBQUFBLFFBQ1g7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBU0UsY0FBYyxHQUFHLEdBQUc7QUFDbEIsY0FBSSxLQUFLO0FBQ1QsaUJBQU8sS0FBSyxjQUFjLENBQUMsRUFBRSxNQUFNLENBQUMsRUFBRSxTQUFTO0FBQUEsUUFDbkQ7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBU0UsYUFBYSxHQUFHO0FBQ2QsY0FBSSxDQUFDLEtBQUssRUFBRSxRQUFRLFlBQVcsTUFBTyxPQUFPO0FBQzNDO0FBQUEsVUFDTjtBQUdJLG1CQUFTLElBQUksR0FBRyxJQUFJLEtBQUssMEJBQTBCLFFBQVEsS0FBSztBQUM5RCxjQUFFLGdCQUFnQixLQUFLLDBCQUEwQixDQUFDLENBQUM7QUFBQSxVQUN6RDtBQUVJLGNBQUksS0FBSyxnQ0FBZ0MsU0FBUyxFQUFFLE9BQU8sR0FBRztBQUM1RCxjQUFFLGdCQUFnQixPQUFPO0FBQ3pCLGNBQUUsZ0JBQWdCLFFBQVE7QUFBQSxVQUNoQztBQUVJLGNBQUksTUFBTSxFQUFFO0FBQ1osaUJBQU8sUUFBUSxNQUFNO0FBQ25CLGlCQUFLLGFBQWEsR0FBRztBQUNyQixrQkFBTSxJQUFJO0FBQUEsVUFDaEI7QUFBQSxRQUNBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVNFLGdCQUFnQixTQUFTO0FBQ3ZCLGNBQUksYUFBYSxLQUFLLGNBQWMsT0FBTyxFQUFFO0FBQzdDLGNBQUksZUFBZSxHQUFHO0FBQ3BCLG1CQUFPO0FBQUEsVUFDYjtBQUVJLGNBQUksYUFBYTtBQUdqQixlQUFLLGFBQWEsUUFBUSxxQkFBcUIsR0FBRyxHQUFHLFNBQVUsVUFBVTtBQUN2RSxnQkFBSSxPQUFPLFNBQVMsYUFBYSxNQUFNO0FBQ3ZDLGdCQUFJLGNBQWMsUUFBUSxLQUFLLFFBQVEsUUFBUSxLQUFLLElBQUksSUFBSSxNQUFNO0FBQ2xFLDBCQUFjLEtBQUssY0FBYyxRQUFRLEVBQUUsU0FBUztBQUFBLFVBQzFELENBQUs7QUFFRCxpQkFBTyxhQUFhO0FBQUEsUUFDeEI7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBU0UsZ0JBQWdCLEdBQUc7QUFDakIsY0FBSSxDQUFDLEtBQUssY0FBYyxLQUFLLG1CQUFtQixHQUFHO0FBQ2pELG1CQUFPO0FBQUEsVUFDYjtBQUVJLGNBQUksU0FBUztBQUdiLGNBQUksT0FBTyxFQUFFLGNBQWMsWUFBWSxFQUFFLGNBQWMsSUFBSTtBQUN6RCxnQkFBSSxLQUFLLFFBQVEsU0FBUyxLQUFLLEVBQUUsU0FBUyxHQUFHO0FBQzNDLHdCQUFVO0FBQUEsWUFDbEI7QUFFTSxnQkFBSSxLQUFLLFFBQVEsU0FBUyxLQUFLLEVBQUUsU0FBUyxHQUFHO0FBQzNDLHdCQUFVO0FBQUEsWUFDbEI7QUFBQSxVQUNBO0FBR0ksY0FBSSxPQUFPLEVBQUUsT0FBTyxZQUFZLEVBQUUsT0FBTyxJQUFJO0FBQzNDLGdCQUFJLEtBQUssUUFBUSxTQUFTLEtBQUssRUFBRSxFQUFFLEdBQUc7QUFDcEMsd0JBQVU7QUFBQSxZQUNsQjtBQUVNLGdCQUFJLEtBQUssUUFBUSxTQUFTLEtBQUssRUFBRSxFQUFFLEdBQUc7QUFDcEMsd0JBQVU7QUFBQSxZQUNsQjtBQUFBLFVBQ0E7QUFFSSxpQkFBTztBQUFBLFFBQ1g7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFVRSxPQUFPLEdBQUcsS0FBSztBQUNiLGNBQUksVUFBVSxDQUFDLFVBQVUsU0FBUyxRQUFRLEVBQUUsU0FBUyxHQUFHO0FBRXhELGVBQUssYUFBYSxLQUFLLG9CQUFvQixHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsU0FBVSxTQUFTO0FBRXZFLGdCQUFJLFNBQVM7QUFFWCx1QkFBUyxJQUFJLEdBQUcsSUFBSSxRQUFRLFdBQVcsUUFBUSxLQUFLO0FBQ2xELG9CQUFJLEtBQUssbUJBQW1CLEtBQUssUUFBUSxXQUFXLENBQUMsRUFBRSxLQUFLLEdBQUc7QUFDN0QseUJBQU87QUFBQSxnQkFDbkI7QUFBQSxjQUNBO0FBR1Esa0JBQ0UsUUFBUSxZQUFZLFlBQ3BCLEtBQUssbUJBQW1CLEtBQUssUUFBUSxTQUFTLEdBQzlDO0FBQ0EsdUJBQU87QUFBQSxjQUNqQjtBQUFBLFlBQ0E7QUFFTSxtQkFBTztBQUFBLFVBQ2IsQ0FBSztBQUFBLFFBQ0w7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVdFLGdCQUFnQixNQUFNLFNBQVMsVUFBVSxVQUFVO0FBQ2pELHFCQUFXLFlBQVk7QUFDdkIsb0JBQVUsUUFBUSxZQUFXO0FBQzdCLGNBQUksUUFBUTtBQUNaLGlCQUFPLEtBQUssWUFBWTtBQUN0QixnQkFBSSxXQUFXLEtBQUssUUFBUSxVQUFVO0FBQ3BDLHFCQUFPO0FBQUEsWUFDZjtBQUNNLGdCQUNFLEtBQUssV0FBVyxZQUFZLFlBQzNCLENBQUMsWUFBWSxTQUFTLEtBQUssVUFBVSxJQUN0QztBQUNBLHFCQUFPO0FBQUEsWUFDZjtBQUNNLG1CQUFPLEtBQUs7QUFDWjtBQUFBLFVBQ047QUFDSSxpQkFBTztBQUFBLFFBQ1g7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQUtFLHNCQUFzQixPQUFPO0FBQzNCLGNBQUksT0FBTztBQUNYLGNBQUksVUFBVTtBQUNkLGNBQUksTUFBTSxNQUFNLHFCQUFxQixJQUFJO0FBQ3pDLG1CQUFTLElBQUksR0FBRyxJQUFJLElBQUksUUFBUSxLQUFLO0FBQ25DLGdCQUFJLFVBQVUsSUFBSSxDQUFDLEVBQUUsYUFBYSxTQUFTLEtBQUs7QUFDaEQsZ0JBQUksU0FBUztBQUNYLHdCQUFVLFNBQVMsU0FBUyxFQUFFO0FBQUEsWUFDdEM7QUFDTSxvQkFBUSxXQUFXO0FBR25CLGdCQUFJLG1CQUFtQjtBQUN2QixnQkFBSSxRQUFRLElBQUksQ0FBQyxFQUFFLHFCQUFxQixJQUFJO0FBQzVDLHFCQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sUUFBUSxLQUFLO0FBQ3JDLGtCQUFJLFVBQVUsTUFBTSxDQUFDLEVBQUUsYUFBYSxTQUFTLEtBQUs7QUFDbEQsa0JBQUksU0FBUztBQUNYLDBCQUFVLFNBQVMsU0FBUyxFQUFFO0FBQUEsY0FDeEM7QUFDUSxrQ0FBb0IsV0FBVztBQUFBLFlBQ3ZDO0FBQ00sc0JBQVUsS0FBSyxJQUFJLFNBQVMsZ0JBQWdCO0FBQUEsVUFDbEQ7QUFDSSxpQkFBTyxFQUFFLE1BQU0sUUFBTztBQUFBLFFBQzFCO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBT0UsZ0JBQWdCRixPQUFNO0FBQ3BCLGNBQUksU0FBU0EsTUFBSyxxQkFBcUIsT0FBTztBQUM5QyxtQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLFFBQVEsS0FBSztBQUN0QyxnQkFBSSxRQUFRLE9BQU8sQ0FBQztBQUNwQixnQkFBSSxPQUFPLE1BQU0sYUFBYSxNQUFNO0FBQ3BDLGdCQUFJLFFBQVEsZ0JBQWdCO0FBQzFCLG9CQUFNLHdCQUF3QjtBQUM5QjtBQUFBLFlBQ1I7QUFDTSxnQkFBSSxZQUFZLE1BQU0sYUFBYSxXQUFXO0FBQzlDLGdCQUFJLGFBQWEsS0FBSztBQUNwQixvQkFBTSx3QkFBd0I7QUFDOUI7QUFBQSxZQUNSO0FBQ00sZ0JBQUksVUFBVSxNQUFNLGFBQWEsU0FBUztBQUMxQyxnQkFBSSxTQUFTO0FBQ1gsb0JBQU0sd0JBQXdCO0FBQzlCO0FBQUEsWUFDUjtBQUVNLGdCQUFJLFVBQVUsTUFBTSxxQkFBcUIsU0FBUyxFQUFFLENBQUM7QUFDckQsZ0JBQUksV0FBVyxRQUFRLFdBQVcsUUFBUTtBQUN4QyxvQkFBTSx3QkFBd0I7QUFDOUI7QUFBQSxZQUNSO0FBR00sZ0JBQUksdUJBQXVCLENBQUMsT0FBTyxZQUFZLFNBQVMsU0FBUyxJQUFJO0FBQ3JFLGdCQUFJLG1CQUFtQixTQUFVLEtBQUs7QUFDcEMscUJBQU8sQ0FBQyxDQUFDLE1BQU0scUJBQXFCLEdBQUcsRUFBRSxDQUFDO0FBQUEsWUFDbEQ7QUFDTSxnQkFBSSxxQkFBcUIsS0FBSyxnQkFBZ0IsR0FBRztBQUMvQyxtQkFBSyxJQUFJLDRDQUE0QztBQUNyRCxvQkFBTSx3QkFBd0I7QUFDOUI7QUFBQSxZQUNSO0FBR00sZ0JBQUksTUFBTSxxQkFBcUIsT0FBTyxFQUFFLENBQUMsR0FBRztBQUMxQyxvQkFBTSx3QkFBd0I7QUFDOUI7QUFBQSxZQUNSO0FBRU0sZ0JBQUksV0FBVyxLQUFLLHNCQUFzQixLQUFLO0FBRS9DLGdCQUFJLFNBQVMsV0FBVyxLQUFLLFNBQVMsUUFBUSxHQUFHO0FBRS9DLG9CQUFNLHdCQUF3QjtBQUM5QjtBQUFBLFlBQ1I7QUFFTSxnQkFBSSxTQUFTLFFBQVEsTUFBTSxTQUFTLFVBQVUsR0FBRztBQUMvQyxvQkFBTSx3QkFBd0I7QUFDOUI7QUFBQSxZQUNSO0FBRU0sa0JBQU0sd0JBQXdCLFNBQVMsT0FBTyxTQUFTLFVBQVU7QUFBQSxVQUN2RTtBQUFBLFFBQ0E7QUFBQTtBQUFBLFFBR0UsZUFBZUEsT0FBTTtBQUNuQixlQUFLO0FBQUEsWUFDSCxLQUFLLG9CQUFvQkEsT0FBTSxDQUFDLE9BQU8sV0FBVyxRQUFRLENBQUM7QUFBQSxZQUMzRCxTQUFVLE1BQU07QUFHZCxrQkFBSSxLQUFLLE9BQU8sS0FBSyxRQUFRLFdBQVcsS0FBSyxLQUFLLEdBQUcsR0FBRztBQUV0RCxvQkFBSSxRQUFRLEtBQUssUUFBUSxXQUFXLEtBQUssS0FBSyxHQUFHO0FBQ2pELG9CQUFJLE1BQU0sQ0FBQyxNQUFNLGlCQUFpQjtBQUNoQztBQUFBLGdCQUNaO0FBSVUsb0JBQUksb0JBQW9CO0FBQ3hCLHlCQUFTLElBQUksR0FBRyxJQUFJLEtBQUssV0FBVyxRQUFRLEtBQUs7QUFDL0Msc0JBQUksT0FBTyxLQUFLLFdBQVcsQ0FBQztBQUM1QixzQkFBSSxLQUFLLFNBQVMsT0FBTztBQUN2QjtBQUFBLGtCQUNkO0FBRVksc0JBQUkseUJBQXlCLEtBQUssS0FBSyxLQUFLLEdBQUc7QUFDN0Msd0NBQW9CO0FBQ3BCO0FBQUEsa0JBQ2Q7QUFBQSxnQkFDQTtBQUlVLG9CQUFJLG1CQUFtQjtBQUNyQixzQkFBSSxZQUFZLE1BQU0sQ0FBQyxFQUFFO0FBQ3pCLHNCQUFJLFlBQVksS0FBSyxJQUFJLFNBQVM7QUFDbEMsc0JBQUksWUFBWSxLQUFLO0FBQ25CLHlCQUFLLGdCQUFnQixLQUFLO0FBQUEsa0JBQ3hDO0FBQUEsZ0JBQ0E7QUFBQSxjQUNBO0FBR1EsbUJBQ0csS0FBSyxPQUFRLEtBQUssVUFBVSxLQUFLLFVBQVUsV0FDNUMsQ0FBQyxLQUFLLFVBQVUsWUFBVyxFQUFHLFNBQVMsTUFBTSxHQUM3QztBQUNBO0FBQUEsY0FDVjtBQUVRLHVCQUFTLElBQUksR0FBRyxJQUFJLEtBQUssV0FBVyxRQUFRLEtBQUs7QUFDL0MsdUJBQU8sS0FBSyxXQUFXLENBQUM7QUFDeEIsb0JBQ0UsS0FBSyxTQUFTLFNBQ2QsS0FBSyxTQUFTLFlBQ2QsS0FBSyxTQUFTLE9BQ2Q7QUFDQTtBQUFBLGdCQUNaO0FBQ1Usb0JBQUksU0FBUztBQUNiLG9CQUFJLDZCQUE2QixLQUFLLEtBQUssS0FBSyxHQUFHO0FBQ2pELDJCQUFTO0FBQUEsZ0JBQ3JCLFdBQXFCLHNDQUFzQyxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQ2pFLDJCQUFTO0FBQUEsZ0JBQ3JCO0FBQ1Usb0JBQUksUUFBUTtBQUVWLHNCQUFJLEtBQUssWUFBWSxTQUFTLEtBQUssWUFBWSxXQUFXO0FBQ3hELHlCQUFLLGFBQWEsUUFBUSxLQUFLLEtBQUs7QUFBQSxrQkFDbEQsV0FDYyxLQUFLLFlBQVksWUFDakIsQ0FBQyxLQUFLLG9CQUFvQixNQUFNLENBQUMsT0FBTyxTQUFTLENBQUMsRUFBRSxRQUNwRDtBQUdBLHdCQUFJLE1BQU0sS0FBSyxLQUFLLGNBQWMsS0FBSztBQUN2Qyx3QkFBSSxhQUFhLFFBQVEsS0FBSyxLQUFLO0FBQ25DLHlCQUFLLFlBQVksR0FBRztBQUFBLGtCQUNsQztBQUFBLGdCQUNBO0FBQUEsY0FDQTtBQUFBLFlBQ0E7QUFBQTtRQUVBO0FBQUEsUUFFRSxnQkFBZ0IsR0FBRyxNQUFNO0FBQ3ZCLGNBQUksYUFBYSxLQUFLLGNBQWMsR0FBRyxJQUFJLEVBQUU7QUFDN0MsY0FBSSxlQUFlLEdBQUc7QUFDcEIsbUJBQU87QUFBQSxVQUNiO0FBQ0ksY0FBSSxpQkFBaUI7QUFDckIsY0FBSSxXQUFXLEtBQUssb0JBQW9CLEdBQUcsSUFBSTtBQUMvQyxlQUFLO0FBQUEsWUFDSDtBQUFBLFlBQ0EsV0FBVSxrQkFBa0IsS0FBSyxjQUFjLE9BQU8sSUFBSSxFQUFFO0FBQUE7QUFFOUQsaUJBQU8saUJBQWlCO0FBQUEsUUFDNUI7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVFFLG9CQUFvQixHQUFHLEtBQUs7QUFDMUIsY0FBSSxDQUFDLEtBQUssY0FBYyxLQUFLLHdCQUF3QixHQUFHO0FBQ3REO0FBQUEsVUFDTjtBQU9JLGVBQUssYUFBYSxLQUFLLG9CQUFvQixHQUFHLENBQUMsR0FBRyxDQUFDLEdBQUcsU0FBVSxNQUFNO0FBRXBFLGdCQUFJLGNBQWMsU0FBVSxHQUFHO0FBQzdCLHFCQUFPLEVBQUU7QUFBQSxZQUNqQjtBQUVNLGdCQUFJLFNBQVMsUUFBUSxRQUFRLFFBQVE7QUFDckMsZ0JBQUksQ0FBQyxRQUFRO0FBQ1gsa0JBQUksYUFBYTtBQUNqQixrQkFBSSxZQUFZLEtBQUssb0JBQW9CLE1BQU0sQ0FBQyxNQUFNLElBQUksQ0FBQztBQUMzRCxtQkFBSztBQUFBLGdCQUNIO0FBQUEsZ0JBQ0EsVUFBUyxjQUFjLEtBQUssY0FBYyxJQUFJLEVBQUU7QUFBQTtBQUVsRCx1QkFBUyxhQUFhLEtBQUssY0FBYyxJQUFJLEVBQUUsU0FBUztBQUFBLFlBQ2hFO0FBRU0sZ0JBQUksUUFBUSxXQUFXLFlBQVksSUFBSSxHQUFHO0FBQ3hDLHFCQUFPO0FBQUEsWUFDZjtBQUdNLGdCQUFJLEtBQUssZ0JBQWdCLE1BQU0sU0FBUyxJQUFJLFdBQVcsR0FBRztBQUN4RCxxQkFBTztBQUFBLFlBQ2Y7QUFFTSxnQkFBSSxLQUFLLGdCQUFnQixNQUFNLE1BQU0sR0FBRztBQUN0QyxxQkFBTztBQUFBLFlBQ2Y7QUFHTSxnQkFDRSxDQUFDLEdBQUcsS0FBSyxxQkFBcUIsT0FBTyxDQUFDLEVBQUU7QUFBQSxjQUN0QyxTQUFPLElBQUk7QUFBQSxZQUNyQixHQUNRO0FBQ0EscUJBQU87QUFBQSxZQUNmO0FBRU0sZ0JBQUksU0FBUyxLQUFLLGdCQUFnQixJQUFJO0FBRXRDLGlCQUFLLElBQUksMEJBQTBCLElBQUk7QUFFdkMsZ0JBQUksZUFBZTtBQUVuQixnQkFBSSxTQUFTLGVBQWUsR0FBRztBQUM3QixxQkFBTztBQUFBLFlBQ2Y7QUFFTSxnQkFBSSxLQUFLLGNBQWMsTUFBTSxHQUFHLElBQUksSUFBSTtBQUl0QyxrQkFBSSxJQUFJLEtBQUsscUJBQXFCLEdBQUcsRUFBRTtBQUN2QyxrQkFBSSxNQUFNLEtBQUsscUJBQXFCLEtBQUssRUFBRTtBQUMzQyxrQkFBSSxLQUFLLEtBQUsscUJBQXFCLElBQUksRUFBRSxTQUFTO0FBQ2xELGtCQUFJLFFBQVEsS0FBSyxxQkFBcUIsT0FBTyxFQUFFO0FBQy9DLGtCQUFJLGlCQUFpQixLQUFLLGdCQUFnQixNQUFNO0FBQUEsZ0JBQzlDO0FBQUEsZ0JBQ0E7QUFBQSxnQkFDQTtBQUFBLGdCQUNBO0FBQUEsZ0JBQ0E7QUFBQSxnQkFDQTtBQUFBLGNBQ1YsQ0FBUztBQUVELGtCQUFJLGFBQWE7QUFDakIsa0JBQUksU0FBUyxLQUFLLG9CQUFvQixNQUFNO0FBQUEsZ0JBQzFDO0FBQUEsZ0JBQ0E7QUFBQSxnQkFDQTtBQUFBLGNBQ1YsQ0FBUztBQUVELHVCQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sUUFBUSxLQUFLO0FBRXRDLHlCQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sQ0FBQyxFQUFFLFdBQVcsUUFBUSxLQUFLO0FBQ3BELHNCQUFJLEtBQUssbUJBQW1CLEtBQUssT0FBTyxDQUFDLEVBQUUsV0FBVyxDQUFDLEVBQUUsS0FBSyxHQUFHO0FBQy9ELDJCQUFPO0FBQUEsa0JBQ3JCO0FBQUEsZ0JBQ0E7QUFHVSxvQkFDRSxPQUFPLENBQUMsRUFBRSxZQUFZLFlBQ3RCLEtBQUssbUJBQW1CLEtBQUssT0FBTyxDQUFDLEVBQUUsU0FBUyxHQUNoRDtBQUNBLHlCQUFPO0FBQUEsZ0JBQ25CO0FBRVU7QUFBQSxjQUNWO0FBRVEsa0JBQUksWUFBWSxLQUFLLGNBQWMsSUFBSTtBQUd2QyxrQkFDRSxLQUFLLFFBQVEsUUFBUSxLQUFLLFNBQVMsS0FDbkMsS0FBSyxRQUFRLGFBQWEsS0FBSyxTQUFTLEdBQ3hDO0FBQ0EsdUJBQU87QUFBQSxjQUNqQjtBQUVRLGtCQUFJLGdCQUFnQixVQUFVO0FBQzlCLGtCQUFJLGNBQWMsS0FBSyxnQkFBZ0IsSUFBSTtBQUMzQyxrQkFBSSxjQUFjLENBQUMsUUFBUSxNQUFNLElBQUksRUFBRTtBQUFBLGdCQUNyQyxNQUFNLEtBQUssS0FBSyxjQUFjO0FBQUE7QUFFaEMsa0JBQUksY0FBYyxLQUFLLGdCQUFnQixNQUFNLFdBQVc7QUFDeEQsa0JBQUksZ0JBQWdCLEtBQUssZ0JBQWdCLE1BQU0sUUFBUTtBQUd2RCxvQkFBTSxtQkFBbUIsTUFBTTtBQUM3QixzQkFBTSxPQUFPLENBQUE7QUFDYixvQkFBSSxDQUFDLGlCQUFpQixNQUFNLEtBQUssSUFBSSxNQUFNLEtBQUs7QUFDOUMsdUJBQUssS0FBSywyQkFBMkIsR0FBRyxPQUFPLENBQUMsR0FBRztBQUFBLGdCQUMvRDtBQUNVLG9CQUFJLENBQUMsVUFBVSxLQUFLLEdBQUc7QUFDckIsdUJBQUssS0FBSyx3Q0FBd0MsRUFBRSxRQUFRLENBQUMsR0FBRztBQUFBLGdCQUM1RTtBQUNVLG9CQUFJLFFBQVEsS0FBSyxNQUFNLElBQUksQ0FBQyxHQUFHO0FBQzdCLHVCQUFLLEtBQUssaUNBQWlDLEtBQUssT0FBTyxDQUFDLEdBQUc7QUFBQSxnQkFDdkU7QUFDVSxvQkFDRSxDQUFDLFVBQ0QsQ0FBQyxpQkFDRCxpQkFBaUIsT0FDakIsZ0JBQWdCLE9BQ2YsUUFBUSxLQUFLLE1BQU0sTUFDcEIsY0FBYyxHQUNkO0FBQ0EsdUJBQUs7QUFBQSxvQkFDSCx1Q0FBdUMsY0FBYyxTQUFTLEdBQUcsaUJBQWlCLFdBQVc7QUFBQTtnQkFFM0c7QUFDVSxvQkFDRSxDQUFDLFVBQ0QsU0FBUyxNQUNULGNBQWMsTUFBTSxLQUFLLHNCQUN6QjtBQUNBLHVCQUFLO0FBQUEsb0JBQ0gsK0NBQStDLFdBQVc7QUFBQTtnQkFFeEU7QUFDVSxvQkFBSSxVQUFVLE1BQU0sY0FBYyxNQUFNLEtBQUssc0JBQXNCO0FBQ2pFLHVCQUFLO0FBQUEsb0JBQ0gsOENBQThDLFdBQVc7QUFBQTtnQkFFdkU7QUFDVSxvQkFBSyxlQUFlLEtBQUssZ0JBQWdCLE1BQU8sYUFBYSxHQUFHO0FBQzlELHVCQUFLO0FBQUEsb0JBQ0gsaUNBQWlDLFVBQVUsbUJBQW1CLGFBQWE7QUFBQTtnQkFFekY7QUFDVSxvQkFBSSxRQUFRLEtBQUssZ0JBQWdCLEdBQUc7QUFDbEMsdUJBQUs7QUFBQSxvQkFDSCwyQkFBMkIsR0FBRyxpQkFBaUIsV0FBVztBQUFBO2dCQUV4RTtBQUVVLG9CQUFJLEtBQUssUUFBUTtBQUNmLHVCQUFLLElBQUksaUJBQWlCLElBQUk7QUFDOUIseUJBQU87QUFBQSxnQkFDbkI7QUFFVSx1QkFBTztBQUFBLGNBQ2pCO0FBRVEsa0JBQUksZUFBZSxpQkFBZ0I7QUFHbkMsa0JBQUksVUFBVSxjQUFjO0FBQzFCLHlCQUFTLElBQUksR0FBRyxJQUFJLEtBQUssU0FBUyxRQUFRLEtBQUs7QUFDN0Msc0JBQUksUUFBUSxLQUFLLFNBQVMsQ0FBQztBQUUzQixzQkFBSSxNQUFNLFNBQVMsU0FBUyxHQUFHO0FBQzdCLDJCQUFPO0FBQUEsa0JBQ3JCO0FBQUEsZ0JBQ0E7QUFDVSxvQkFBSSxXQUFXLEtBQUsscUJBQXFCLElBQUksRUFBRTtBQUUvQyxvQkFBSSxPQUFPLFVBQVU7QUFDbkIseUJBQU87QUFBQSxnQkFDbkI7QUFBQSxjQUNBO0FBQ1EscUJBQU87QUFBQSxZQUNmO0FBQ00sbUJBQU87QUFBQSxVQUNiLENBQUs7QUFBQSxRQUNMO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxRQVNFLG1CQUFtQixHQUFHLFFBQVE7QUFDNUIsY0FBSSx3QkFBd0IsS0FBSyxhQUFhLEdBQUcsSUFBSTtBQUNyRCxjQUFJRCxRQUFPLEtBQUssYUFBYSxDQUFDO0FBQzlCLGlCQUFPQSxTQUFRQSxTQUFRLHVCQUF1QjtBQUM1QyxnQkFBSSxPQUFPLEtBQUssTUFBTUEsT0FBTUEsTUFBSyxZQUFZLE1BQU1BLE1BQUssRUFBRSxHQUFHO0FBQzNELGNBQUFBLFFBQU8sS0FBSyxrQkFBa0JBLEtBQUk7QUFBQSxZQUMxQyxPQUFhO0FBQ0wsY0FBQUEsUUFBTyxLQUFLLGFBQWFBLEtBQUk7QUFBQSxZQUNyQztBQUFBLFVBQ0E7QUFBQSxRQUNBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFRRSxjQUFjLEdBQUc7QUFDZixjQUFJLGVBQWUsS0FBSyxvQkFBb0IsR0FBRyxDQUFDLE1BQU0sSUFBSSxDQUFDO0FBQzNELGVBQUssYUFBYSxjQUFjLFNBQVUsTUFBTTtBQUM5QyxnQkFBSSxlQUFlLEtBQUssZ0JBQWdCLElBQUksSUFBSTtBQUNoRCxnQkFBSSxjQUFjO0FBQ2hCLG1CQUFLLElBQUksMENBQTBDLElBQUk7QUFBQSxZQUMvRDtBQUNNLG1CQUFPO0FBQUEsVUFDYixDQUFLO0FBQUEsUUFDTDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsUUFTRSx1QkFBdUIsTUFBTTtBQUMzQixjQUFJLEtBQUssV0FBVyxRQUFRLEtBQUssV0FBVyxNQUFNO0FBQ2hELG1CQUFPO0FBQUEsVUFDYjtBQUNJLGNBQUksVUFBVSxLQUFLLGNBQWMsTUFBTSxLQUFLO0FBQzVDLGVBQUssSUFBSSxvQ0FBb0MsU0FBUyxLQUFLLGFBQWE7QUFDeEUsaUJBQU8sS0FBSyxnQkFBZ0IsS0FBSyxlQUFlLE9BQU8sSUFBSTtBQUFBLFFBQy9EO0FBQUEsUUFFRSxjQUFjLE1BQU07QUFDbEIsa0JBQVEsS0FBSyxTQUFTLFFBQVE7QUFBQSxRQUNsQztBQUFBLFFBRUUsWUFBWSxNQUFNO0FBQ2hCLGVBQUssU0FBUyxLQUFLLFNBQVMsQ0FBQztBQUFBLFFBQ2pDO0FBQUEsUUFFRSxtQkFBbUIsTUFBTTtBQUV2QixrQkFDRyxDQUFDLEtBQUssU0FBUyxLQUFLLE1BQU0sV0FBVyxZQUNyQyxDQUFDLEtBQUssU0FBUyxLQUFLLE1BQU0sY0FBYyxhQUN6QyxDQUFDLEtBQUssYUFBYSxRQUFRO0FBQUEsV0FFMUIsQ0FBQyxLQUFLLGFBQWEsYUFBYSxLQUMvQixLQUFLLGFBQWEsYUFBYSxLQUFLLFVBQ25DLEtBQUssYUFDSixLQUFLLFVBQVUsWUFDZixLQUFLLFVBQVUsU0FBUyxnQkFBZ0I7QUFBQSxRQUVsRDtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLFFBY0UsUUFBUTtBQUVOLGNBQUksS0FBSyxtQkFBbUIsR0FBRztBQUM3QixnQkFBSSxVQUFVLEtBQUssS0FBSyxxQkFBcUIsR0FBRyxFQUFFO0FBQ2xELGdCQUFJLFVBQVUsS0FBSyxrQkFBa0I7QUFDbkMsb0JBQU0sSUFBSTtBQUFBLGdCQUNSLGdDQUFnQyxVQUFVO0FBQUE7WUFFcEQ7QUFBQSxVQUNBO0FBR0ksZUFBSyxzQkFBc0IsS0FBSyxJQUFJO0FBR3BDLGNBQUksU0FBUyxLQUFLLGlCQUFpQixDQUFBLElBQUssS0FBSyxXQUFXLEtBQUssSUFBSTtBQUdqRSxlQUFLLGVBQWUsS0FBSyxJQUFJO0FBRTdCLGVBQUssY0FBYTtBQUVsQixjQUFJLFdBQVcsS0FBSyxvQkFBb0IsTUFBTTtBQUM5QyxlQUFLLFlBQVk7QUFDakIsZUFBSyxnQkFBZ0IsU0FBUztBQUU5QixjQUFJLGlCQUFpQixLQUFLLGFBQVk7QUFDdEMsY0FBSSxDQUFDLGdCQUFnQjtBQUNuQixtQkFBTztBQUFBLFVBQ2I7QUFFSSxlQUFLLElBQUksY0FBYyxlQUFlLFNBQVM7QUFFL0MsZUFBSyxvQkFBb0IsY0FBYztBQUt2QyxjQUFJLENBQUMsU0FBUyxTQUFTO0FBQ3JCLGdCQUFJLGFBQWEsZUFBZSxxQkFBcUIsR0FBRztBQUN4RCxnQkFBSSxXQUFXLFFBQVE7QUFDckIsdUJBQVMsVUFBVSxXQUFXLENBQUMsRUFBRSxZQUFZLEtBQUk7QUFBQSxZQUN6RDtBQUFBLFVBQ0E7QUFFSSxjQUFJLGNBQWMsZUFBZTtBQUNqQyxpQkFBTztBQUFBLFlBQ0wsT0FBTyxLQUFLO0FBQUEsWUFDWixRQUFRLFNBQVMsVUFBVSxLQUFLO0FBQUEsWUFDaEMsS0FBSyxLQUFLO0FBQUEsWUFDVixNQUFNLEtBQUs7QUFBQSxZQUNYLFNBQVMsS0FBSyxZQUFZLGNBQWM7QUFBQSxZQUN4QztBQUFBLFlBQ0EsUUFBUSxZQUFZO0FBQUEsWUFDcEIsU0FBUyxTQUFTO0FBQUEsWUFDbEIsVUFBVSxTQUFTLFlBQVksS0FBSztBQUFBLFlBQ3BDLGVBQWUsU0FBUztBQUFBO1FBRTlCO0FBQUE7QUFHZ0M7QUFHOUIseUJBQWlCRTtBQUFBLE1BQ25CO0FBQUE7Ozs7Ozs7OztBQzVzRkEsVUFBSSxVQUFVO0FBQUE7QUFBQTtBQUFBLFFBR1osb0JBQ0U7QUFBQSxRQUNGLHNCQUFzQjtBQUFBO0FBR3hCLGVBQVMsY0FBYyxNQUFNO0FBRTNCLGdCQUNHLENBQUMsS0FBSyxTQUFTLEtBQUssTUFBTSxXQUFXLFdBQ3RDLENBQUMsS0FBSyxhQUFhLFFBQVE7QUFBQSxTQUUxQixDQUFDLEtBQUssYUFBYSxhQUFhLEtBQy9CLEtBQUssYUFBYSxhQUFhLEtBQUssVUFDbkMsS0FBSyxhQUNKLEtBQUssVUFBVSxZQUNmLEtBQUssVUFBVSxTQUFTLGdCQUFnQjtBQUFBLE1BRWhEO0FBVUEsZUFBUyxxQkFBcUIsS0FBSyxVQUFVLElBQUk7QUFHL0MsWUFBSSxPQUFPLFdBQVcsWUFBWTtBQUNoQyxvQkFBVSxFQUFFLG1CQUFtQixRQUFPO0FBQUEsUUFDMUM7QUFFRSxZQUFJLGlCQUFpQjtBQUFBLFVBQ25CLFVBQVU7QUFBQSxVQUNWLGtCQUFrQjtBQUFBLFVBQ2xCLG1CQUFtQjtBQUFBO0FBRXJCLGtCQUFVLE9BQU8sT0FBTyxnQkFBZ0IsT0FBTztBQUUvQyxZQUFJLFFBQVEsSUFBSSxpQkFBaUIsaUJBQWlCO0FBU2xELFlBQUksVUFBVSxJQUFJLGlCQUFpQixVQUFVO0FBQzdDLFlBQUksUUFBUSxRQUFRO0FBQ2xCLGNBQUksTUFBTSxJQUFJLElBQUksS0FBSztBQUN2QixXQUFBLEVBQUcsUUFBUSxLQUFLLFNBQVMsU0FBVSxNQUFNO0FBQ3ZDLGdCQUFJLElBQUksS0FBSyxVQUFVO0FBQUEsVUFDN0IsQ0FBSztBQUNELGtCQUFRLE1BQU0sS0FBSyxHQUFHO0FBQUEsUUFDMUI7QUFFRSxZQUFJLFFBQVE7QUFHWixlQUFPLENBQUEsRUFBRyxLQUFLLEtBQUssT0FBTyxTQUFVLE1BQU07QUFDekMsY0FBSSxDQUFDLFFBQVEsa0JBQWtCLElBQUksR0FBRztBQUNwQyxtQkFBTztBQUFBLFVBQ2I7QUFFSSxjQUFJLGNBQWMsS0FBSyxZQUFZLE1BQU0sS0FBSztBQUM5QyxjQUNFLFFBQVEsbUJBQW1CLEtBQUssV0FBVyxLQUMzQyxDQUFDLFFBQVEscUJBQXFCLEtBQUssV0FBVyxHQUM5QztBQUNBLG1CQUFPO0FBQUEsVUFDYjtBQUVJLGNBQUksS0FBSyxRQUFRLE1BQU0sR0FBRztBQUN4QixtQkFBTztBQUFBLFVBQ2I7QUFFSSxjQUFJLG9CQUFvQixLQUFLLFlBQVksS0FBSSxFQUFHO0FBQ2hELGNBQUksb0JBQW9CLFFBQVEsa0JBQWtCO0FBQ2hELG1CQUFPO0FBQUEsVUFDYjtBQUVJLG1CQUFTLEtBQUssS0FBSyxvQkFBb0IsUUFBUSxnQkFBZ0I7QUFFL0QsY0FBSSxRQUFRLFFBQVEsVUFBVTtBQUM1QixtQkFBTztBQUFBLFVBQ2I7QUFDSSxpQkFBTztBQUFBLFFBQ1gsQ0FBRztBQUFBLE1BQ0g7QUFFZ0M7QUFHOUIseUJBQWlCO0FBQUEsTUFDbkI7QUFBQTs7Ozs7Ozs7QUN4SEEsUUFBSUEsZUFBY0UscUJBQUE7QUFDbEIsUUFBSSx1QkFBdUJDLDZCQUFBO0FBRTNCLGtCQUFpQjtBQUFBLE1BQ2YsYUFBQUg7QUFBQSxNQUNBO0FBQUE7Ozs7QUNRRixXQUFBLFFBQUEsTUFBQTtBQUNFLFVBQUEsS0FBQSxTQUFBLGNBQUEsY0FBQSxJQUFBLElBQUE7QUFDQSxXQUFBLElBQUEsU0FBQSxLQUFBLEtBQUE7QUFBQSxFQUNGO0FBRUEsV0FBQSxNQUFBLFVBQUE7QUFDRSxVQUFBLEtBQUEsU0FBQSxjQUFBLGtCQUFBLFFBQUEsSUFBQTtBQUNBLFdBQUEsSUFBQSxTQUFBLEtBQUEsS0FBQTtBQUFBLEVBQ0Y7QUFFQSxXQUFBLGVBQUE7QUFDRSxVQUFBLFdBQUEsTUFBQSx3QkFBQSxLQUFBLFFBQUEsU0FBQSxLQUFBLFFBQUEsTUFBQSxLQUFBLFFBQUEsY0FBQSxLQUFBO0FBTUEsUUFBQSxTQUFBLFFBQUE7QUFDQSxVQUFBLFNBQUEsU0FBQSxjQUFBLGdCQUFBO0FBQ0EsV0FBQSxRQUFBLGFBQUEsVUFBQSxLQUFBO0FBQUEsRUFDRjtBQUVBLFdBQUEsa0JBQUE7QUFDRSxVQUFBLFdBQUEsU0FBQSxVQUFBLElBQUE7QUFDQSxhQUFBLGlCQUFBLHlCQUFBLEVBQUEsUUFBQSxDQUFBLE9BQUEsR0FBQSxRQUFBO0FBQ0EsVUFBQSxTQUFBLElBQUFBLG1CQUFBQSxZQUFBLFFBQUE7QUFDQSxVQUFBLFVBQUEsT0FBQSxNQUFBO0FBQ0EsVUFBQSxTQUFBLFNBQUEsU0FBQSxTQUFBLFNBQUEsSUFBQSxLQUFBO0FBQ0EsVUFBQSxPQUFBLFNBQUEsV0FBQSxTQUFBLEtBQUEsYUFBQTtBQUNBLFVBQUEsV0FBQSxJQUFBLGdCQUFBLEVBQUEsY0FBQSxPQUFBLGdCQUFBLFVBQUE7QUFDQSxVQUFBLFdBQUEsU0FBQSxTQUFBLElBQUE7QUFDQSxVQUFBLE1BQUEsU0FBQTtBQUNBLFVBQUEsY0FBQSxRQUFBLGFBQUEsS0FBQSxNQUFBLGdCQUFBLEtBQUE7QUFDQSxVQUFBLFlBQUEsYUFBQTtBQUNBLFdBQUEsRUFBQSxPQUFBLEtBQUEsVUFBQSxNQUFBLEVBQUEsV0FBQSxjQUFBO0FBQUEsRUFDRjtBQUVBLFFBQUEsYUFBQSxvQkFBQTtBQUFBLElBQW1DLFNBQUEsQ0FBQSxZQUFBO0FBQUEsSUFDWCxPQUFBO0FBRXBCLGNBQUEsUUFBQSxVQUFBLFlBQUEsQ0FBQSxTQUFBLFNBQUEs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TUFBTSxNQUFNLHNCQUFzQixLQUFLO0FBQ25FLFlBQU0saUJBQWlCLENBQUMsS0FBSyxtQkFBbUIsSUFBSSxNQUFNLE1BQU0sU0FBUztBQUN6RSxhQUFPLHdCQUF3Qix1QkFBdUI7QUFBQSxJQUN4RDtBQUFBLElBQ0Esc0JBQXNCLFNBQVM7QUFDN0IsVUFBSSxVQUFVO0FBQ2QsWUFBTSxLQUFLLENBQUMsVUFBVTtBQUNwQixZQUFJLEtBQUsseUJBQXlCLEtBQUssR0FBRztBQUN4QyxlQUFLLG1CQUFtQixJQUFJLE1BQU0sS0FBSyxTQUFTO0FBQ2hELGdCQUFNLFdBQVc7QUFDakIsb0JBQVU7QUFDVixjQUFJLFlBQVksU0FBUyxpQkFBa0I7QUFDM0MsZUFBSyxrQkFBaUI7QUFBQSxRQUN4QjtBQUFBLE1BQ0Y7QUFDQSx1QkFBaUIsV0FBVyxFQUFFO0FBQzlCLFdBQUssY0FBYyxNQUFNLG9CQUFvQixXQUFXLEVBQUUsQ0FBQztBQUFBLElBQzdEO0FBQUEsRUFDRjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OyIsInhfZ29vZ2xlX2lnbm9yZUxpc3QiOlswLDEsMiwzLDQsNSw2LDgsOSwxMCwxMV19
extract;