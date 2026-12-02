(function (root) {
  if (typeof module === 'object' && module.exports) {
    module.exports = Object.assign({},
      require('./automaton.js'),
      require('./execution.js'),
      require('./json.js'),
      require('./layout.js')
    );
  }
})(typeof self !== 'undefined' ? self : this);