// Scanner Enhanced Module - 增强扫描器
// 使用站点模板进行题目扫描

(function () {
  "use strict";

  class EnhancedScanner {
    constructor() {
      this.questions = [];
    }

    /**
     * 使用模板扫描题目
     * @param {Object} template 站点模板
     * @returns {Object} 扫描结果 { success: boolean, questions: Array, count: number }
     */
    scanWithTemplate(template) {
      console.log("[EnhancedScanner] 开始使用模板扫描:", template.siteName);

      this.questions = [];
      const selectors = template.selectors;
      const features = template.features || {};

      try {
        // 检查是否是分页式模板
        if (features.pagination) {
          return this._scanPaginated(template);
        }

        // 非分页模板：获取所有题目容器
        const questionElements = document.querySelectorAll(
          selectors.questionContainer
        );

        if (questionElements.length === 0) {
          console.warn("[EnhancedScanner] 未找到题目容器");
          return { success: false, questions: [], count: 0 };
        }

        console.log(
          `[EnhancedScanner] 找到 ${questionElements.length} 个题目容器`
        );

        // 遍历每个题目
        questionElements.forEach((element, index) => {
          const question = this._parseQuestionWithTemplate(
            element,
            index,
            template
          );
          if (question) {
            this.questions.push(question);
          }
        });

        console.log(
          `[EnhancedScanner] 扫描完成，解析成功 ${this.questions.length} 道题`
        );

        return {
          success: this.questions.length > 0,
          questions: this.questions,
          count: this.questions.length,
        };
      } catch (error) {
        console.error("[EnhancedScanner] 扫描失败:", error);
        return {
          success: false,
          questions: [],
          count: 0,
          error: error.message,
        };
      }
    }

    /**
     * 使用模板解析单个题目
     * @private
     */
    _parseQuestionWithTemplate(element, index, template) {
      const selectors = template.selectors;
      const questionTypes = selectors.questionTypes;

      // 确定题目类型
      let questionType = null;
      let typeSelectors = null;

      if (selectors.questionTypes.detectByAttribute) {
        // 通过属性判断类型
        const attrName = selectors.questionTypes.detectByAttribute;
        const typeValue = element.getAttribute(attrName);

        // 查找匹配的类型
        for (const [type, config] of Object.entries(questionTypes)) {
          if (type === "detectByAttribute") continue;
          if (config.typeValue === typeValue) {
            questionType = type;
            typeSelectors = config;
            break;
          }
        }
      } else {
        // 通过选择器判断类型
        for (const [type, config] of Object.entries(questionTypes)) {
          if (type === "detectByAttribute") continue;
          if (element.matches(config.container)) {
            questionType = type;
            typeSelectors = config;
            break;
          }
        }
      }

      if (!questionType) {
        console.warn("[EnhancedScanner] 无法确定题目类型:", element);
        return null;
      }

      // 构建题目对象
      const question = {
        index: index,
        type: questionType,
        text: "",
        options: [],
        inputs: [],
        answered: false,
        element: element,
      };

      // 提取题目文本
      const titleElement = element.querySelector(typeSelectors.title);
      if (titleElement) {
        question.text = this._cleanText(titleElement.textContent);
      }

      // 根据类型提取选项或输入框
      if (questionType === "single" || questionType === "multiple") {
        question.options = this._parseOptions(element, typeSelectors, template);
      } else if (questionType === "fill") {
        question.inputs = this._parseInputs(element, typeSelectors);
      }

      console.log(
        `[EnhancedScanner] 题目${index + 1} [${questionType}]:`,
        question.text.substring(0, 30) + "..."
      );

      return question;
    }

    /**
     * 解析选项
     * @private
     */
    _parseOptions(container, typeSelectors, template) {
      const options = [];
      const optionElements = container.querySelectorAll(
        typeSelectors.optionItem
      );

      optionElements.forEach((optionEl, idx) => {
        // 查找input元素
        const input = optionEl.querySelector(typeSelectors.optionInput);
        if (!input) return;

        // 查找label文本
        const labelEl = optionEl.querySelector(typeSelectors.optionLabel);
        let optionText = labelEl ? labelEl.textContent.trim() : "";

        // 提取选项字母
        let optionLabel = String.fromCharCode(65 + idx); // 默认A, B, C...

        if (typeSelectors.optionLabelPattern && optionText) {
          const pattern = new RegExp(typeSelectors.optionLabelPattern);
          const match = optionText.match(pattern);
          if (match && match[1]) {
            optionLabel = match[1];
            // 移除前缀
            optionText = optionText.substring(match[0].length).trim();
          }
        }

        // 生成精确选择器
        const selector = this._generateSelector(input, template);

        options.push({
          label: optionLabel,
          text: optionText,
          selector: selector,
          element: input,
        });
      });

      return options;
    }

    /**
     * 解析输入框
     * @private
     */
    _parseInputs(container, typeSelectors) {
      const inputs = [];
      const inputElements = container.querySelectorAll(typeSelectors.inputs);

      inputElements.forEach((input) => {
        const selector = this._generateSelector(input);
        inputs.push({
          selector: selector,
          element: input,
        });
      });

      return inputs;
    }

    /**
     * 生成元素的精确CSS选择器
     * @private
     */
    _generateSelector(element, template) {
      // 优先级1: ID选择器
      if (element.id) {
        return `#${element.id}`;
      }

      // 优先级2: name属性选择器
      if (element.name) {
        const tagName = element.tagName.toLowerCase();
        if (element.type) {
          return `${tagName}[name="${element.name}"][type="${element.type}"]`;
        }
        return `${tagName}[name="${element.name}"]`;
      }

      // 优先级3: 唯一属性选择器
      const uniqueAttrs = ["data-id", "data-index", "data-value"];
      for (const attr of uniqueAttrs) {
        if (element.hasAttribute(attr)) {
          const value = element.getAttribute(attr);
          return `${element.tagName.toLowerCase()}[${attr}="${value}"]`;
        }
      }

      // 优先级4: class + nth-child
      if (element.className) {
        const parent = element.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children);
          const index = siblings.indexOf(element) + 1;
          const className = element.className.split(" ")[0];
          return `.${className}:nth-child(${index})`;
        }
      }

      // 后备: 生成完整路径
      return this._getFullPath(element);
    }

    /**
     * 获取元素的完整路径
     * @private
     */
    _getFullPath(element) {
      const path = [];
      let current = element;

      while (current && current.nodeType === Node.ELEMENT_NODE) {
        let selector = current.tagName.toLowerCase();

        if (current.id) {
          selector = `#${current.id}`;
          path.unshift(selector);
          break;
        }

        if (current.className) {
          const classList = current.className.trim().split(/\s+/);
          if (classList.length > 0 && classList[0]) {
            selector += `.${classList[0]}`;
          }
        }

        const parent = current.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter(
            (e) => e.tagName === current.tagName
          );
          if (siblings.length > 1) {
            const index = siblings.indexOf(current) + 1;
            selector += `:nth-of-type(${index})`;
          }
        }

        path.unshift(selector);
        current = parent;

        // 限制路径深度
        if (path.length > 5) break;
      }

      return path.join(" > ");
    }

    /**
     * 清理文本
     * @private
     */
    _cleanText(text) {
      return text
        .replace(/\s+/g, " ")
        .replace(/[\r\n]+/g, " ")
        .trim()
        .substring(0, 1000);
    }

    /**
     * 分页扫描 - 用于一次只显示一题的平台
     * @private
     */
    async _scanPaginated(template) {
      console.log("[EnhancedScanner] 开始分页扫描...");
      const selectors = template.selectors;
      const navigation = selectors.navigation || {};
      const progress = selectors.progress || {};

      // 获取总题数
      let totalQuestions = 0;
      const progressText = document.querySelector(progress.container || '.datika-progress');
      if (progressText) {
        const match = progressText.textContent.match(progress.pattern || /(\d+)\/(\d+)/);
        if (match) {
          totalQuestions = parseInt(match[2]);
        }
      }

      if (totalQuestions === 0) {
        // 尝试通过答题卡获取总题数
        const answerItems = document.querySelectorAll(navigation.answerCardItem || '.question-card');
        if (answerItems.length > 0) {
          totalQuestions = answerItems.length;
        }
      }

      if (totalQuestions === 0) {
        console.warn("[EnhancedScanner] 无法获取总题数");
        return { success: false, questions: [], count: 0 };
      }

      console.log(`[EnhancedScanner] 检测到 ${totalQuestions} 道题目，开始逐页扫描...`);

      // 从第一题开始扫描
      let currentIndex = 0;
      let retryCount = 0;
      const maxRetries = 3;

      while (currentIndex < totalQuestions && retryCount < maxRetries) {
        // 获取当前页面的题目
        const questionElement = document.querySelector(selectors.questionContainer);
        if (questionElement) {
          const question = this._parseQuestionWithTemplate(questionElement, currentIndex, template);
          if (question) {
            question.pageIndex = currentIndex + 1;
            this.questions.push(question);
            console.log(`[EnhancedScanner] 第 ${currentIndex + 1} 题扫描成功`);
          }
        }

        // 导航到下一题
        currentIndex++;

        if (currentIndex < totalQuestions) {
          // 找到下一题按钮并点击
          const nextBtn = this._findNextButton(navigation);
          if (nextBtn && !nextBtn.disabled) {
            nextBtn.click();
            // 等待页面更新
            await this._sleep(800);
          } else {
            console.warn("[EnhancedScanner] 下一题按钮不可用");
            retryCount++;
          }
        }
      }

      console.log(`[EnhancedScanner] 分页扫描完成，共 ${this.questions.length} 道题`);

      return {
        success: this.questions.length > 0,
        questions: this.questions,
        count: this.questions.length,
      };
    }

    /**
     * 查找下一题按钮
     * @private
     */
    _findNextButton(navigation) {
      // 尝试多种方式查找下一题按钮
      const allButtons = document.querySelectorAll('button');

      for (const btn of allButtons) {
        const text = btn.textContent?.trim();
        if (text === '下一题' || text === '下一题 ') {
          return btn;
        }
      }

      // 尝试通过class查找
      const primaryBtns = document.querySelectorAll('.sjy-button--primary');
      for (const btn of primaryBtns) {
        if (btn.textContent?.includes('下一题')) {
          return btn;
        }
      }

      // 尝试通过上一题/下一题文本特征
      const navBtns = document.querySelectorAll('button');
      for (const btn of navBtns) {
        const text = btn.textContent?.trim();
        if (text && text.length < 10) {
          // 简短文本的按钮可能是导航按钮
          if (btn.className.includes('primary') || btn.className.includes('is-plain')) {
            if (text.includes('题')) {
              return btn;
            }
          }
        }
      }

      return null;
    }

    /**
     * 等待指定毫秒
     * @private
     */
    _sleep(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 获取扫描结果
     */
    getQuestions() {
      return this.questions;
    }
  }

  // 导出到全局
  window.EnhancedScanner = EnhancedScanner;

  console.log("[EnhancedScanner] 模块已加载");
})();
