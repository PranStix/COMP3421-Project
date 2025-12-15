const debounce = (func, wait) => {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
};

const createRipple = (e, button) => {
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x = e.clientX - rect.left - size / 2;
  const y = e.clientY - rect.top - size / 2;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = x + 'px';
  ripple.style.top = y + 'px';
  button.appendChild(ripple);
  setTimeout(() => ripple.remove(), 600);
};

class Modal {
  constructor() {
    this.overlay = document.querySelector('.modal-overlay');
    this.closeBtn = document.querySelector('.modal-close');
    if (!this.overlay) this.createModal();
    this.init();
  }

  createModal() {
    const modalHTML = `
      <div class="modal-overlay">
        <div class="modal-content">
          <button class="modal-close" aria-label="Close modal">&times;</button>
          <div class="modal-header">
            <img src="" alt="" class="modal-image">
            <div class="modal-title-section">
              <h2 class="modal-title"></h2>
              <div class="recipe-meta-modal"></div>
            </div>
          </div>
          <div class="modal-body">
            <div class="recipe-section">
              <h3><span class="section-icon">🥘</span> Ingredients</h3>
              <ul class="ingredients-list"></ul>
            </div>
            <div class="recipe-section">
              <h3><span class="section-icon">👨‍🍳</span> Instructions</h3>
              <ol class="instructions-list"></ol>
            </div>
            <div class="recipe-section comments-section" id="comments-section">
              <h3><span class="section-icon">💬</span> Comments</h3>
              <div id="comments-container"></div>
              <div id="comment-form-container"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.overlay = document.querySelector('.modal-overlay');
    this.closeBtn = document.querySelector('.modal-close');
  }

  init() {
    this.closeBtn?.addEventListener('click', () => this.close());
    this.overlay?.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  open(recipeData) {
    if (!this.overlay) return;
    
    document.body.style.overflow = 'hidden';
    this.currentRecipeId = recipeData.id;
    
    const imageEl = this.overlay.querySelector('.modal-image');
    if (imageEl) imageEl.src = recipeData.image_path || `https://picsum.photos/1000/600?random=${recipeData.id || 1}`;
    
    const titleEl = this.overlay.querySelector('.modal-title');
    if (titleEl) titleEl.textContent = recipeData.title;
    
    const metaEl = this.overlay.querySelector('.recipe-meta-modal');
    if (metaEl) {
      metaEl.innerHTML = `
        <div class="meta-item"><span style="margin-right: 0.5rem;">⏱️</span>${recipeData.cook_time || 'N/A'} mins</div>
        ${generateTags(recipeData.dietary_tags)}
        ${generateTags(recipeData.equipment_tags)}
      `;
    }
    
    const ingredientsList = this.overlay.querySelector('.ingredients-list');
    if (ingredientsList && recipeData.ingredients) {
      ingredientsList.innerHTML = '';
      recipeData.ingredients.split('\n').filter(i => i.trim()).forEach(ingredient => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="check-mark">✓</span> ${ingredient.trim()}`;
        ingredientsList.appendChild(li);
      });
    }
    
    const instructionsList = this.overlay.querySelector('.instructions-list');
    if (instructionsList && recipeData.instructions) {
      instructionsList.innerHTML = '';
      recipeData.instructions.split('\n').filter(i => i.trim()).forEach(instruction => {
        const li = document.createElement('li');
        li.textContent = instruction.trim();
        instructionsList.appendChild(li);
      });
    }
    
    this.loadComments();
    
    this.overlay.classList.add('active');
  }

  close() {
    if (!this.overlay) return;
    this.overlay.classList.remove('active');
    document.body.style.overflow = '';
    const commentsContainer = document.getElementById('comments-container');
    const commentFormContainer = document.getElementById('comment-form-container');
    if (commentsContainer) commentsContainer.innerHTML = '';
    if (commentFormContainer) commentFormContainer.innerHTML = '';
  }

  async loadComments() {
    const container = document.getElementById('comments-container');
    const formContainer = document.getElementById('comment-form-container');
    if (!container) return;
    
    try {
      const response = await fetch(`/api/comments/${this.currentRecipeId}`);
      const comments = await response.json();
      
      if (comments.length === 0) {
        container.innerHTML = '<p class="no-comments">No comments yet. Be the first to share your thoughts!</p>';
      } else {
        container.innerHTML = comments.map(comment => `
          <div class="comment-item">
            <div class="comment-header">
              <span class="comment-author">${comment.username || 'Anonymous'}</span>
              <span class="comment-date">${new Date(comment.created_at).toLocaleDateString()}</span>
            </div>
            <p class="comment-text">${comment.comment}</p>
          </div>
        `).join('');
      }
      
      const userEmail = localStorage.getItem('userEmail');
      if (userEmail) {
        formContainer.innerHTML = `
          <form id="comment-form" onsubmit="submitComment(event, '${userEmail}')">
            <textarea id="comment-input" placeholder="Share your experience with this recipe..." required></textarea>
            <button type="submit" class="btn-primary">Post Comment</button>
          </form>
        `;
      } else {
        formContainer.innerHTML = `
          <div class="login-prompt">
            <p>Want to share your thoughts?</p>
            <button onclick="window.location.href='login.html'" class="btn-primary">Login to Comment</button>
          </div>
        `;
      }
    } catch (error) {
      container.innerHTML = '<p class="error-message">Failed to load comments</p>';
    }
  }
}

class ParticleSystem {
  constructor() {
    this.canvas = document.getElementById('particle-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  createParticle() {
    return {
      x: Math.random() * this.canvas.width,
      y: Math.random() * this.canvas.height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size: Math.random() * 4 + 1,
      opacity: Math.random() * 0.3 + 0.1,
      color: Math.random() > 0.6 ? '#f97316' : '#10b981'
    };
  }

  animate() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.particles.length < 60) this.particles.push(this.createParticle());
    
    this.particles.forEach(particle => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x < 0 || particle.x > this.canvas.width) particle.vx *= -1;
      if (particle.y < 0 || particle.y > this.canvas.height) particle.vy *= -1;
      
      this.ctx.beginPath();
      this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      this.ctx.fillStyle = particle.color;
      this.ctx.globalAlpha = particle.opacity;
      this.ctx.fill();
    });
    
    this.ctx.globalAlpha = 1;
    requestAnimationFrame(() => this.animate());
  }
}

class Typewriter {
  constructor(element, texts, speed = 100) {
    this.element = element;
    this.texts = texts;
    this.speed = speed;
    this.textIndex = 0;
    this.charIndex = 0;
    this.isDeleting = false;
    this.type();
  }

  type() {
    if (!this.element) return;
    
    const currentText = this.texts[this.textIndex];
    if (this.isDeleting) {
      this.element.textContent = currentText.substring(0, this.charIndex - 1);
      this.charIndex--;
    } else {
      this.element.textContent = currentText.substring(0, this.charIndex + 1);
      this.charIndex++;
    }
    
    let typeSpeed = this.isDeleting ? this.speed / 2 : this.speed;
    
    if (!this.isDeleting && this.charIndex === currentText.length) {
      typeSpeed = 2000;
      this.isDeleting = true;
    } else if (this.isDeleting && this.charIndex === 0) {
      this.isDeleting = false;
      this.textIndex = (this.textIndex + 1) % this.texts.length;
      typeSpeed = 500;
    }
    
    setTimeout(() => this.type(), typeSpeed);
  }
}

class Carousel {
  constructor(container) {
    this.container = container;
    this.track = container.querySelector('.carousel-track');
    this.slides = container.querySelectorAll('.carousel-slide');
    this.prevBtn = container.querySelector('.carousel-nav.prev');
    this.nextBtn = container.querySelector('.carousel-nav.next');
    this.currentIndex = 0;
    this.autoPlayInterval = null;
    if (!this.track) return;
    this.init();
  }

  init() {
    this.prevBtn?.addEventListener('click', () => this.prev());
    this.nextBtn?.addEventListener('click', () => this.next());
    this.startAutoPlay();
    this.container.addEventListener('mouseenter', () => this.stopAutoPlay());
    this.container.addEventListener('mouseleave', () => this.startAutoPlay());
  }

  startAutoPlay() {
    this.autoPlayInterval = setInterval(() => this.next(), 5000);
  }

  stopAutoPlay() {
    if (this.autoPlayInterval) {
      clearInterval(this.autoPlayInterval);
      this.autoPlayInterval = null;
    }
  }

  updateTrack() {
    if (!this.track) return;
    
    if (typeof gsap !== 'undefined') {
      gsap.to(this.track, {
        x: -this.currentIndex * 100 + '%',
        duration: 0.6,
        ease: 'power2.inOut'
      });
    } else {
      this.track.style.transform = `translateX(-${this.currentIndex * 100}%)`;
    }
  }

  next() {
    this.currentIndex = (this.currentIndex + 1) % (this.slides.length || 1);
    this.updateTrack();
  }

  prev() {
    this.currentIndex = (this.currentIndex - 1 + (this.slides.length || 1)) % (this.slides.length || 1);
    this.updateTrack();
  }
}

async function fetchRecipes(query = '') {
  try {
    const response = await fetch(`/api/recipes${query}`);
    if (!response.ok) throw new Error('Failed to fetch recipes');
    return await response.json();
  } catch (error) {
    return [];
  }
}

async function fetchRecipe(id) {
  try {
    const response = await fetch(`/api/recipes/${id}`);
    if (!response.ok) throw new Error('Recipe not found');
    return await response.json();
  } catch (error) {
    return null;
  }
}

function attachCardListeners() {
  document.querySelectorAll('.recipe-card').forEach(card => {
    card.addEventListener('click', async (e) => {
      if (e.target.closest('.favorite-btn')) return;
      
      e.preventDefault();
      const recipe = await fetchRecipe(card.dataset.recipeId);
      if (recipe) modal.open(recipe);
    });
    card.addEventListener('mousedown', (e) => {
      if (e.button === 0) createRipple(e, card);
    });
  });
}

function generateTags(tagsStr) {
  if (!tagsStr || tagsStr === 'null' || tagsStr === 'undefined') return '';
  
  let tagArray = [];
  
  if (Array.isArray(tagsStr)) {
    tagArray = tagsStr.map(String);
  } else if (typeof tagsStr === 'object') {
    tagArray = Object.values(tagsStr).map(String);
  } else if (typeof tagsStr === 'string') {
    const trimmed = tagsStr.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        tagArray = Array.isArray(parsed) ? parsed.map(String) : [trimmed];
      } catch (e) {
        tagArray = trimmed.split(',').map(s => s.trim());
      }
    } else if (trimmed.includes(',')) {
      tagArray = trimmed.split(',').map(s => s.trim());
    } else if (trimmed) {
      tagArray = [trimmed];
    }
  } else if (tagsStr) {
    tagArray = [String(tagsStr)];
  }
  
  tagArray = tagArray.filter(tag => tag && tag !== '[object Object]' && tag.length > 0);
  return tagArray.map(tag => `<span class="tag">${tag}</span>`).join('');
}

function renderRecipeCard(recipe) {
  if (!recipe || !recipe.id) return '';
  
  const imagePath = recipe.image_path || `https://picsum.photos/400/300?random=${recipe.id}`;
  const userEmail = localStorage.getItem('userEmail');
  const isFavorited = userEmail && recipe.favorited;
  
  return `
    <div class="recipe-card reveal" data-recipe-id="${recipe.id}">
      <div class="recipe-image-container">
        <img src="${imagePath}" alt="${recipe.title || 'Recipe'}" loading="lazy">
        <button class="favorite-btn ${isFavorited ? 'favorited' : ''}" 
                onclick="toggleFavorite(event, '${recipe.id}', this)" 
                title="${isFavorited ? 'Remove from favorites' : 'Add to favorites'}">
          <span class="heart-icon">${isFavorited ? '❤️' : '🤍'}</span>
        </button>
      </div>
      <div class="recipe-content">
        <h3>${recipe.title || 'Untitled'}</h3>
        <p class="cook-time">⏱️ ${recipe.cook_time || 'N/A'} minutes</p>
        <div class="tags-container">
          ${generateTags(recipe.dietary_tags)}
          ${generateTags(recipe.equipment_tags)}
        </div>
      </div>
    </div>
  `;
}

function buildFilterUI() {
  const content = document.getElementById('content');
  if (!content || document.getElementById('filter-form')) return;
  
  content.innerHTML = `
    <div class="filter-section reveal">
      <div class="filter-header">
        <h2 class="section-title">All Recipes</h2>
        <button class="filter-toggle" id="toggle-filters">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>
          </svg>
          Show Filters
        </button>
      </div>
      <div class="filter-form" id="filter-form">
        <div class="filter-group">
          <label>Max Cook Time</label>
          <select id="max_cook_time">
            <option value="">Any time</option>
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="60">1 hour</option>
            <option value="90">1.5 hours</option>
          </select>
        </div>
        <div class="filter-group">
          <label>Dietary Tags</label>
          <div class="checkbox-wrapper" id="dietary-filters"></div>
        </div>
        <div class="filter-group">
          <label>Equipment Tags</label>
          <div class="checkbox-wrapper" id="equipment-filters"></div>
        </div>
        <button id="apply-filters" class="btn-primary">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          Apply Filters
        </button>
      </div>
    </div>
    <div class="recipe-grid reveal-stagger" id="recipe-grid">
      <div class="skeleton card" style="height: 300px; border-radius: 20px;"></div>
      <div class="skeleton card" style="height: 300px; border-radius: 20px;"></div>
      <div class="skeleton card" style="height: 300px; border-radius: 20px;"></div>
    </div>
  `;
}

async function loadRecipes(query = '') {
  const content = document.getElementById('content');
  if (!content) return;
  
  const urlParams = new URLSearchParams(window.location.search);
  const searchQuery = urlParams.get('search');
  if (searchQuery) {
    const checkSearch = setInterval(() => {
      const searchInput = document.getElementById('search-input');
      if (searchInput) {
        searchInput.value = decodeURIComponent(searchQuery);
        performSearch(decodeURIComponent(searchQuery));
        clearInterval(checkSearch);
      }
    }, 50);
    return;
  }
  
  if (!document.getElementById('filter-form')) {
    buildFilterUI();
  }
  
  const recipes = await fetchRecipes(query);
  const grid = document.getElementById('recipe-grid');
  
  if (!grid) return;
  
  if (recipes.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem;">
        <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#f97316" stroke-width="1.5" style="margin: 0 auto 2rem; opacity: 0.5;">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.35-4.35"></path>
          <path d="M11 8v6l3 1.5"></path>
        </svg>
        <h3 style="margin-bottom: 1rem;">No recipes found</h3>
        <p style="color: var(--text-medium); margin-bottom: 2rem;">Try adjusting your filters or add the first recipe!</p>
        <a href="add.html" class="btn-primary">Add Recipe</a>
      </div>
    `;
  } else {
    grid.innerHTML = recipes.map(renderRecipeCard).join('');
    setTimeout(() => attachCardListeners(), 100);
    revealOnScroll();
  }
}

function initFilters() {
  document.addEventListener('click', function(e) {
    if (e.target.id === 'toggle-filters' || e.target.closest('#toggle-filters')) {
      e.preventDefault();
      e.stopPropagation();
      
      const toggleBtn = document.getElementById('toggle-filters');
      const filterForm = document.getElementById('filter-form');
      
      if (!filterForm || !toggleBtn) return;
      
      filterForm.classList.toggle('visible');
      const isVisible = filterForm.classList.contains('visible');
      const svgIcon = isVisible ? 
        '<line x1="5" y1="12" x2="19" y2="12"></line><line x1="12" y1="5" x2="12" y2="19"></line>' : 
        '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>';
      toggleBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          ${svgIcon}
        </svg>
        ${isVisible ? 'Hide Filters' : 'Show Filters'}
      `;
    }
    
    if (e.target.id === 'apply-filters' || e.target.closest('#apply-filters')) {
      e.preventDefault();
      
      const cookTime = document.getElementById('max_cook_time')?.value;
      const dietaryChecks = Array.from(document.querySelectorAll('#dietary-filters input:checked')).map(ch => ch.value);
      const equipmentChecks = Array.from(document.querySelectorAll('#equipment-filters input:checked')).map(ch => ch.value);
      
      const params = new URLSearchParams();
      if (cookTime) params.append('cook_time', cookTime);
      if (dietaryChecks.length) params.append('dietary_tags', dietaryChecks.join(','));
      if (equipmentChecks.length) params.append('equipment_tags', equipmentChecks.join(','));
      
      loadRecipes(`?${params.toString()}`).then(() => {
        setTimeout(() => {
          const filterForm = document.getElementById('filter-form');
          if (filterForm) {
            filterForm.classList.add('visible');
          }
        }, 50);
      });
    }
  });
  
  populateFilterOptions();
  
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.toString()) {
    setTimeout(() => {
      const filterForm = document.getElementById('filter-form');
      const toggleBtn = document.getElementById('toggle-filters');
      if (filterForm && toggleBtn) {
        filterForm.classList.add('visible');
        toggleBtn.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <line x1="12" y1="5" x2="12" y2="19"></line>
          </svg>
          Hide Filters
        `;
      }
    }, 100);
  }
}

function populateFilterOptions() {
  const dietaryOptions = ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Keto', 'Low-Carb'];
  const equipmentOptions = ['Microwave', 'Stove', 'Oven', 'Blender', 'No Equipment', 'Air Fryer'];
  
  const dietaryContainer = document.getElementById('dietary-filters');
  const equipmentContainer = document.getElementById('equipment-filters');
  
  if (dietaryContainer && dietaryContainer.children.length === 0) {
    dietaryContainer.innerHTML = dietaryOptions.map(opt => `
      <label class="checkbox-label">
        <input type="checkbox" value="${opt}" id="dietary-${opt}">
        <span>${opt}</span>
      </label>
    `).join('');
  }
  
  if (equipmentContainer && equipmentContainer.children.length === 0) {
    equipmentContainer.innerHTML = equipmentOptions.map(opt => `
      <label class="checkbox-label">
        <input type="checkbox" value="${opt}" id="equipment-${opt}">
        <span>${opt}</span>
      </label>
    `).join('');
  }
}

function initLoader() {
  const loader = document.querySelector('.loader');
  const progressFill = document.querySelector('.progress-fill');
  if (!loader || !progressFill) return;
  
  loader.style.display = 'flex';
  loader.style.opacity = '1';
  
  if (typeof gsap !== 'undefined') {
    gsap.timeline()
      .set(progressFill, { width: '0%' })
      .to(progressFill, {
        width: '100%',
        duration: 2,
        ease: 'power2.inOut'
      })
      .to(loader, {
        opacity: 0,
        duration: 0.6,
        onComplete: () => loader.style.display = 'none'
      });
  } else {
    progressFill.style.transition = 'width 2s ease-in-out';
    progressFill.style.width = '100%';
    setTimeout(() => {
      loader.style.transition = 'opacity 0.6s';
      loader.style.opacity = '0';
      setTimeout(() => loader.style.display = 'none', 600);
    }, 2000);
  }
}

function revealOnScroll() {
  const reveals = document.querySelectorAll('.reveal, .reveal-stagger > *');
  if (reveals.length === 0) return;
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('visible');
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
  
  reveals.forEach(el => observer.observe(el));
}

function initNavigation() {
  let lastScrollY = 0;
  const navbar = document.querySelector('.navbar');
  const navMenu = document.querySelector('.nav-menu');
  const navToggle = document.querySelector('.nav-toggle');
  
  if (!navbar) return;
  
  const logoSvg = document.querySelector('.nav-logo svg');
  if (logoSvg) {
    logoSvg.innerHTML = `
      <circle cx="20" cy="20" r="18" fill="var(--primary-color)"/>
      <path d="M15,20 Q20,15 25,20 Q20,25 15,20">
        <animate attributeName="d" values="M15,20 Q20,15 25,20 Q20,25 15,20;M20,15 Q25,20 20,25 Q15,20 20,15;M15,20 Q20,15 25,20 Q20,25 15,20" dur="3s" repeatCount="indefinite"/>
      </path>
    `;
  }

  window.addEventListener('scroll', debounce(() => {
    const currentScrollY = window.scrollY;
    if (currentScrollY > 100) {
      if (currentScrollY > lastScrollY) {
        navbar.classList.add('hidden');
      } else {
        navbar.classList.remove('hidden');
      }
    } else {
      navbar.classList.remove('hidden');
    }
    lastScrollY = currentScrollY;
  }, 10));

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      navMenu.classList.toggle('active');
      navToggle.classList.toggle('active');
      document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
    });
    
    document.addEventListener('click', (e) => {
      if (!navMenu.contains(e.target) && !navToggle.contains(e.target)) {
        navMenu.classList.remove('active');
        navToggle.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
    
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (navMenu && navMenu.classList.contains('active')) {
          navMenu.classList.remove('active');
          navToggle?.classList.remove('active');
          document.body.style.overflow = '';
        }
        if (modal) modal.close();
      }
    });
  }
}

function initFormEnhancements() {
  document.querySelectorAll('.form-group input, .form-group textarea').forEach(input => {
    const label = input.previousElementSibling;
    if (!label || label.tagName !== 'LABEL') return;
    
    input.addEventListener('focus', () => {
      label.style.color = 'var(--primary-color)';
      label.style.transform = 'translateY(-2px)';
    });
    
    input.addEventListener('blur', () => {
      label.style.color = 'var(--text-dark)';
      label.style.transform = 'translateY(0)';
    });
  });
  
  document.querySelectorAll('.btn-primary, .btn-ghost, .submit-button, .filter-toggle').forEach(button => {
    button.addEventListener('click', (e) => createRipple(e, button));
  });
}

async function loadFeaturedRecipes() {
  const recipes = await fetchRecipes('?cook_time=30');
  const track = document.getElementById('featured-track');
  if (!track) return;
  
  const featured = recipes.slice(0, 3);
  track.innerHTML = featured.map((recipe, index) => `
    <div class="carousel-slide">
      <img src="${recipe.image_path || `https://picsum.photos/600/400?random=${index + 1}`}" 
           alt="${recipe.title}" loading="lazy">
      <div class="slide-overlay">
        <h3>${recipe.title}</h3>
        <p>Cook time: ${recipe.cook_time} minutes</p>
      </div>
    </div>
  `).join('');
}

function initAuthState() {
  const navMenu = document.querySelector('.nav-menu');
  if (!navMenu) return;
  
  const lastNavItem = navMenu.querySelector('li:last-child');
  if (!lastNavItem) return;
  
  const userEmail = localStorage.getItem('userEmail');
  
  if (userEmail) {
    const username = userEmail.split('@')[0];
    const capitalizedUsername = username.charAt(0).toUpperCase() + username.slice(1);
    
    lastNavItem.innerHTML = `
      <div class="auth-section">
        <span class="nav-greeting" title="${userEmail}">Hello, ${capitalizedUsername}</span>
        <a href="#" class="nav-logout" onclick="logout(event)">Logout</a>
      </div>
    `;
    
    const mobileLoginItem = document.querySelector('.mobile-bottom-nav [href="login.html"]');
    if (mobileLoginItem) {
      mobileLoginItem.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
        Logout
      `;
      mobileLoginItem.href = '#';
      mobileLoginItem.onclick = (e) => {
        e.preventDefault();
        logout(e);
      };
    }
  } else {
    lastNavItem.innerHTML = `<a href="login.html" class="nav-link">Login</a>`;
    
    const mobileLoginItem = document.querySelector('.mobile-bottom-nav [href="#"]');
    if (mobileLoginItem && mobileLoginItem.querySelector('svg')) {
      mobileLoginItem.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
        Login
      `;
      mobileLoginItem.href = 'login.html';
      mobileLoginItem.onclick = null;
    }
  }
}

function initMobileFeatures() {
  const isMobile = window.innerWidth <= 768;
  if (!isMobile) return;
  
  addMobileBottomNav();
  initSwipeGestures();
  optimizeTouchInteractions();
}

function addMobileBottomNav() {
  if (document.querySelector('.mobile-bottom-nav')) return;
  
  const userEmail = localStorage.getItem('userEmail');
  const isLoggedIn = !!userEmail;
  
  const bottomNav = document.createElement('nav');
  bottomNav.className = 'mobile-bottom-nav show';
  
  bottomNav.innerHTML = `
    <a href="index.html" class="mobile-nav-item ${window.location.pathname.includes('index') ? 'active' : ''}" data-page="index.html">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
      Home
    </a>
    <a href="recipes.html" class="mobile-nav-item ${window.location.pathname.includes('recipes') ? 'active' : ''}" data-page="recipes.html">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>
      Recipes
    </a>
    <a href="add.html" class="mobile-nav-item ${window.location.pathname.includes('add') ? 'active' : ''}" data-page="add.html">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      Add
    </a>
    <a href="make.html" class="mobile-nav-item ${window.location.pathname.includes('make') ? 'active' : ''}" data-page="make.html">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
      Make
    </a>
    <a href="${isLoggedIn ? '#' : 'login.html'}" class="mobile-nav-item ${window.location.pathname.includes('login') ? 'active' : ''}" ${isLoggedIn ? 'onclick="logout(event)"' : ''}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        ${isLoggedIn ? 
          '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line>' :
          '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>'
        }
      </svg>
      ${isLoggedIn ? 'Logout' : 'Login'}
    </a>
  `;
  
  document.body.appendChild(bottomNav);
}

function initSwipeGestures() {
  document.querySelectorAll('.carousel-container').forEach(carousel => {
    let startX = 0;
    let currentX = 0;
    let isDragging = false;
    
    carousel.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      isDragging = true;
    }, { passive: true });
    
    carousel.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      currentX = e.touches[0].clientX;
    }, { passive: true });
    
    carousel.addEventListener('touchend', () => {
      if (!isDragging) return;
      const diff = startX - currentX;
      const threshold = 50;
      if (Math.abs(diff) > threshold) {
        if (diff > 0) {
          const nextBtn = carousel.querySelector('.carousel-nav.next');
          if (nextBtn) nextBtn.click();
        } else {
          const prevBtn = carousel.querySelector('.carousel-nav.prev');
          if (prevBtn) prevBtn.click();
        }
      }
      isDragging = false;
    });
  });
}

function optimizeTouchInteractions() {
  document.addEventListener('touchstart', () => {}, { passive: true });
  
  document.querySelectorAll('button, .btn-primary, .btn-ghost').forEach(button => {
    button.addEventListener('touchend', (e) => {
      e.preventDefault();
      button.click();
    });
  });
  
  document.addEventListener('touchmove', () => {}, { passive: true });
}

async function initSearch() {
  const searchInput = document.getElementById('search-input');
  const suggestions = document.getElementById('suggestions');
  if (!searchInput || !suggestions) return;
  
  let allRecipes = await fetchRecipes();
  const suggestionData = new Set();
  
  allRecipes.forEach(recipe => {
    suggestionData.add(recipe.title);
    recipe.ingredients?.split('\n').forEach(ing => {
      const ingredient = ing.trim();
      if (ingredient) suggestionData.add(ingredient);
    });
  });
  
  const debouncedSearch = debounce(async (query) => {
    if (query.length < 2) {
      suggestions.style.display = 'none';
      return;
    }
    
    performSearch(query);
    
    const matches = Array.from(suggestionData).filter(item => 
      item.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 8);
    
    if (matches.length > 0) {
      suggestions.innerHTML = matches.map(match => 
        `<div class="suggestion-item" data-query="${match}">${match}</div>`
      ).join('');
      suggestions.style.display = 'block';
    } else {
      suggestions.style.display = 'none';
    }
  }, 300);
  
  searchInput.addEventListener('input', (e) => {
    debouncedSearch(e.target.value);
  });
  
  suggestions.addEventListener('click', (e) => {
    if (e.target.classList.contains('suggestion-item')) {
      const query = e.target.dataset.query;
      searchInput.value = query;
      suggestions.style.display = 'none';
      performSearch(query);
    }
  });
  
  document.getElementById('search-btn')?.addEventListener('click', () => {
    performSearch(searchInput.value);
  });
  
  searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      performSearch(e.target.value);
      suggestions.style.display = 'none';
    }
  });
  
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      suggestions.style.display = 'none';
    }
  });
}

async function performSearch(query) {
  if (!query.trim()) {
    loadRecipes();
    window.history.pushState({}, '', 'recipes.html');
    return;
  }
  
  const titleElement = document.querySelector('.section-title');
  let recipeGrid = document.getElementById('recipe-grid');
  if (!recipeGrid) {
    const content = document.getElementById('content');
    if (content) {
      content.innerHTML = `<div class="recipe-grid reveal-stagger" id="recipe-grid"></div>`;
      recipeGrid = document.getElementById('recipe-grid');
    }
  }
  
  if (!recipeGrid) return;
  
  recipeGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 3rem;">🔍 Searching DormDelights...</p>';
  
  try {
    const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const results = await response.json();
    
    if (titleElement) {
      titleElement.textContent = `Search: "${query}" (${results.length} results)`;
    }
    
    if (results.length === 0) {
      recipeGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 4rem;">
          <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#f97316" stroke-width="1.5" style="margin: 0 auto 2rem; opacity: 0.5;">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          <h3>No recipes found</h3>
          <p style="color: var(--text-medium);">No recipes match "${query}"</p>
          <button class="btn-primary mt-2" onclick="loadRecipes(); document.querySelector('.section-title').textContent = 'All Recipes'; document.getElementById('search-input').value = '';">Clear Search</button>
        </div>
      `;
    } else {
      recipeGrid.innerHTML = results.map(renderRecipeCard).join('');
      requestAnimationFrame(() => {
        attachCardListeners();
        revealOnScroll();
      });
    }
    
    window.history.pushState({}, '', `?search=${encodeURIComponent(query)}`);
  } catch (error) {
    recipeGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #ef4444;">Search failed. Please try again.</p>';
  }
}

async function toggleFavorite(event, recipeId, buttonEl) {
  event.preventDefault();
  event.stopPropagation();
  
  const userEmail = localStorage.getItem('userEmail');
  if (!userEmail) {
    const loginToast = document.createElement('div');
    loginToast.innerHTML = `
      <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: white; padding: 2rem; border-radius: 15px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); z-index: 10000; max-width: 90%; text-align: center;">
        <h3 style="margin-bottom: 1rem;">❤️ Save Recipe?</h3>
        <p style="margin-bottom: 1.5rem;">Please login to save your favorite recipes</p>
        <div style="display: flex; gap: 1rem; justify-content: center;">
          <button onclick="this.closest('div').remove()" class="btn-ghost">Cancel</button>
          <button onclick="window.location.href='login.html'" class="btn-primary">Login</button>
        </div>
      </div>
      <div style="position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 9999;" onclick="this.previousElementSibling.remove(); this.remove();"></div>
    `;
    document.body.appendChild(loginToast);
    return;
  }
  
  const isFavorited = buttonEl.classList.contains('favorited');
  const method = isFavorited ? 'DELETE' : 'POST';
  const url = isFavorited ? `/api/favorites/${userEmail}/${recipeId}` : '/api/favorites';
  
  try {
    const response = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: !isFavorited ? JSON.stringify({ user_email: userEmail, recipe_id: recipeId }) : undefined
    });
    
    if (response.ok) {
      buttonEl.classList.toggle('favorited');
      const heartIcon = buttonEl.querySelector('.heart-icon');
      if (buttonEl.classList.contains('favorited')) {
        heartIcon.textContent = '❤️';
        buttonEl.title = 'Remove from favorites';
        buttonEl.style.transform = 'scale(1.3)';
        setTimeout(() => buttonEl.style.transform = 'scale(1)', 200);
      } else {
        heartIcon.textContent = '🤍';
        buttonEl.title = 'Add to favorites';
      }
    }
  } catch (error) {
    const errorToast = document.createElement('div');
    errorToast.innerHTML = `
      <div style="position: fixed; top: 100px; right: 20px; background: #ef4444; color: white; padding: 1rem 1.5rem; border-radius: 10px; z-index: 10000;">
        Error updating favorite. Please try again.
      </div>
    `;
    document.body.appendChild(errorToast);
    setTimeout(() => errorToast.remove(), 3000);
  }
}

function addFavoritesPage() {
  if (!document.querySelector('[href="favorites.html"]') && localStorage.getItem('userEmail')) {
    const navMenu = document.querySelector('.nav-menu');
    if (navMenu) {
      const li = document.createElement('li');
      li.innerHTML = `<a href="favorites.html" class="nav-link">My Favorites</a>`;
      navMenu.appendChild(li);
    }
  }
}

async function loadUserFavorites() {
  const userEmail = localStorage.getItem('userEmail');
  if (!userEmail) {
    window.location.href = 'login.html';
    return;
  }
  
  const titleEl = document.querySelector('.section-title');
  if (titleEl) titleEl.textContent = 'My Favorites';
  
  const recipes = await fetch(`/api/favorites/${userEmail}`).then(r => r.json());
  const grid = document.getElementById('recipe-grid');
  
  if (recipes.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem;">
        <p style="margin-bottom: 2rem;">You haven't favorited any recipes yet.</p>
        <a href="recipes.html" class="btn-primary">Explore Recipes</a>
      </div>
    `;
  } else {
    grid.innerHTML = recipes.map(renderRecipeCard).join('');
    attachCardListeners();
  }
}

function initRecipeAddForm() {
  const addForm = document.getElementById('add-form');
  if (!addForm) return;
  
  const dietaryTags = ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Keto', 'Low-Carb'];
  const equipmentTags = ['Microwave', 'Stove', 'Oven', 'Blender', 'No Equipment', 'Air Fryer'];
  
  const dietaryContainer = document.getElementById('dietary-tags');
  const equipmentContainer = document.getElementById('equipment-tags');
  
  if (dietaryContainer) {
    dietaryContainer.innerHTML = dietaryTags.map(opt => `
      <label class="checkbox-label">
        <input type="checkbox" value="${opt}" name="dietary_tags">
        <span>${opt}</span>
      </label>
    `).join('');
  }
  
  if (equipmentContainer) {
    equipmentContainer.innerHTML = equipmentTags.map(opt => `
      <label class="checkbox-label">
        <input type="checkbox" value="${opt}" name="equipment_tags">
        <span>${opt}</span>
      </label>
    `).join('');
  }
  
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const submitBtn = addForm.querySelector('.btn-primary');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin"><path d="M12 2v4m0 12v4m8.66-2.66l-2.83-2.83M6.34 6.34l-2.83 2.83m0 8.49l-2.83-2.83m8.49 8.49l-2.83-2.83"></path></svg> Adding...';
    submitBtn.disabled = true;
    
    const formData = new FormData(addForm);
    const dietary = Array.from(document.querySelectorAll('#dietary-tags input:checked')).map(i => i.value).join(',');
    const equipment = Array.from(document.querySelectorAll('#equipment-tags input:checked')).map(i => i.value).join(',');
    
    formData.append('dietary_tags', dietary);
    formData.append('equipment_tags', equipment);
    
    const userEmail = localStorage.getItem('userEmail');
    if (userEmail) formData.append('user_email', userEmail);
    
    try {
      const response = await fetch('/api/recipes', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const successMsg = document.createElement('div');
        successMsg.innerHTML = `
          <div style="position: fixed; top: 100px; right: 20px; background: #10b981; color: white; padding: 1.5rem 2rem; border-radius: 15px; box-shadow: var(--shadow-lg); z-index: 10000; animation: slideInRight 0.5s ease;">
            <h4 style="margin-bottom: 0.5rem;">✓ Recipe Added!</h4>
            <p>Your recipe has been published successfully.</p>
          </div>
        `;
        document.body.appendChild(successMsg);
        setTimeout(() => window.location.href = 'recipes.html', 2000);
      } else {
        const errorData = await response.json();
        alert('Error: ' + errorData.error);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
    }
  });
  
  const imageInput = document.getElementById('image');
  const imagePreview = document.getElementById('image-preview');
  
  imageInput?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        imagePreview.innerHTML = `
          <img src="${e.target.result}" alt="Preview" style="max-width: 200px; border-radius: 10px; border: 2px solid #e5e7eb;">
          <p style="color: #666; font-size: 0.9rem; margin-top: 0.5rem;">${file.name}</p>
        `;
        imagePreview.style.display = 'block';
      };
      reader.readAsDataURL(file);
    } else {
      imagePreview.style.display = 'none';
    }
  });
}

function initLoginForm() {
  const loginForm = document.getElementById('login-form');
  if (!loginForm) return;
  
  const loader = document.getElementById('login-loader');
  if (loader) {
    window.addEventListener('load', () => {
      setTimeout(() => {
        loader.classList.add('hide');
        setTimeout(() => loader.remove(), 500);
      }, 500);
    });
    
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    
    if (navToggle && navMenu) {
      navToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        navMenu.classList.toggle('active');
        navToggle.classList.toggle('active');
      });
      
      document.addEventListener('click', (e) => {
        if (!navMenu.contains(e.target) && !navToggle.contains(e.target)) {
          navMenu.classList.remove('active');
          navToggle.classList.remove('active');
        }
      });
    }
  }
  
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const submitBtn = document.getElementById('login-btn');
    const btnText = document.getElementById('btn-text');
    const email = document.getElementById('email').value;
    
    submitBtn.disabled = true;
    btnText.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;">
        <path d="M12 2v4m0 12v4m8.66-2.66l-2.83-2.83M6.34 6.34l-2.83 2.83m0 8.49l-2.83-2.83m8.49 8.49l-2.83-2.83"></path>
      </svg> Logging in...
    `;
    
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email,
          password: document.getElementById('password').value
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('userEmail', data.email);
        
        const toast = document.createElement('div');
        toast.innerHTML = `
          <div style="position: fixed; top: 100px; right: 20px; background: #10b981; color: white; padding: 1.5rem 2rem; border-radius: 15px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 10000; animation: slideInRight 0.5s ease;">
            <h4 style="margin-bottom: 0.5rem;">✓ Login Successful!</h4>
            <p>Welcome back, ${data.email.split('@')[0]}!</p>
          </div>
        `;
        document.body.appendChild(toast);
        setTimeout(() => window.location.href = 'recipes.html', 1500);
      } else {
        const toast = document.createElement('div');
        toast.innerHTML = `
          <div style="position: fixed; top: 100px; right: 20px; background: #ef4444; color: white; padding: 1.5rem 2rem; border-radius: 15px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 10000; animation: slideInRight 0.5s ease;">
            <h4 style="margin-bottom: 0.5rem;">✗ Login Error</h4>
            <p>Invalid email or password. Please try again.</p>
          </div>
        `;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = 'Login';
    }
  });
}

function initCookingMode() {
  if (!document.getElementById('recipe-selector')) return;

  let currentStep = 0;
  let timerInterval;
  let currentRecipe = null;
  let checkedIngredients = new Set();

  async function loadRecipesForCooking() {
    try {
      const recipes = await fetchRecipes();
      const container = document.getElementById('recipe-selector');
      if (!container) return;

      if (recipes.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 4rem;">
            <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="#f97316" stroke-width="1.5" style="margin: 0 auto 2rem; opacity: 0.5;">
              <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
            </svg>
            <h3>No recipes available</h3>
            <p style="color: var(--text-medium); margin-bottom: 2rem;">Add a recipe to start cooking!</p>
            <a href="add.html" class="btn-primary">Add Recipe</a>
          </div>
        `;
        return;
      }

      container.innerHTML = recipes.map(recipe => `
        <div class="recipe-card" data-recipe-id="${recipe.id}">
          <img src="${recipe.image_path || 'https://picsum.photos/400/300?random=1'}" alt="${recipe.title}" loading="lazy">
          <div class="recipe-content">
            <h3>${recipe.title}</h3>
            <p>⏱️ ${recipe.cook_time || 'N/A'} minutes</p>
            <button class="btn-primary" style="width: 100%; margin-top: 1rem;">Start Cooking</button>
          </div>
        </div>
      `).join('');
      
      container.querySelectorAll('.recipe-card').forEach(card => {
        card.addEventListener('click', async (e) => {
          if (e.target.tagName === 'BUTTON') {
            e.stopPropagation();
          }
          const recipeId = card.dataset.recipeId;
          const recipe = await fetchRecipe(recipeId);
          if (recipe) startCooking(recipe);
        });
      });
    } catch (error) {
    }
  }

  window.startCooking = function(recipe) {
    currentRecipe = recipe;
    currentStep = 0;
    checkedIngredients.clear();
    
    document.getElementById('recipe-selector').style.display = 'none';
    document.getElementById('step-by-step-mode').style.display = 'block';
    
    const ingredients = recipe.ingredients.split('\n').filter(i => i.trim());
    const instructions = recipe.instructions.split('\n').filter(i => i.trim());
    
    renderCookingMode(ingredients, instructions);
  };

  function renderCookingMode(ingredients, instructions) {
    const content = document.getElementById('step-content');
    content.innerHTML = `
      <div style="max-width: 1000px; margin: 0 auto;">
        <div class="cooking-section ingredients-checklist">
          <h3><span class="section-icon">🥘</span> Ingredients Checklist</h3>
          <div class="ingredient-list">
            ${ingredients.map((ingredient, idx) => `
              <label class="ingredient-item">
                <input type="checkbox" onchange="toggleIngredient(this, ${idx})">
                <span class="ingredient-text">${ingredient.trim()}</span>
                <span class="checkmark"></span>
              </label>
            `).join('')}
          </div>
          <div class="progress-bar" style="margin: 2rem 0; height: 8px;">
            <div class="progress-fill" id="ingredient-progress" style="width: 0%; background: var(--secondary-color);"></div>
          </div>
        </div>

        <div class="cooking-section step-navigation">
          <h3><span class="section-icon">👨‍🍳</span> Step-by-Step Instructions</h3>
          <div class="current-step">
            <div class="step-number">${currentStep + 1}</div>
            <p class="step-text">${instructions[currentStep]}</p>
          </div>
          <div class="step-buttons">
            <button class="btn-ghost" onclick="previousStep()" ${currentStep === 0 ? 'disabled' : ''}>← Previous</button>
            <button class="btn-primary" onclick="nextStep()">
              ${currentStep === instructions.length - 1 ? 'Complete! 🎉' : 'Next Step →'}
            </button>
          </div>
        </div>

        <button class="btn-ghost" onclick="exitCookingMode()" style="width: 100%; margin-top: 2rem;">
          ← Back to Recipes
        </button>
      </div>
    `;
  }

  window.toggleIngredient = function(checkbox, index) {
    if (checkbox.checked) {
      checkedIngredients.add(index);
    } else {
      checkedIngredients.delete(index);
    }
    updateIngredientProgress();
  };

  function updateIngredientProgress() {
    const total = document.querySelectorAll('.ingredient-item').length;
    const checked = checkedIngredients.size;
    const percentage = total > 0 ? (checked / total) * 100 : 0;
    const progressBar = document.getElementById('ingredient-progress');
    if (progressBar) progressBar.style.width = percentage + '%';
  }

  window.nextStep = function() {
    const instructions = currentRecipe.instructions.split('\n').filter(i => i.trim());
    if (currentStep < instructions.length - 1) {
      currentStep++;
      updateStepDisplay(instructions);
    } else {
      showToast('🎉 Recipe completed!', 'success');
    }
  };

  window.previousStep = function() {
    const instructions = currentRecipe.instructions.split('\n').filter(i => i.trim());
    if (currentStep > 0) {
      currentStep--;
      updateStepDisplay(instructions);
    }
  };

  function updateStepDisplay(instructions) {
    const stepText = document.querySelector('.step-text');
    const stepNumber = document.querySelector('.step-number');
    if (stepText) stepText.textContent = instructions[currentStep];
    if (stepNumber) stepNumber.textContent = currentStep + 1;
  }

  window.exitCookingMode = function() {
    document.getElementById('recipe-selector').style.display = 'grid';
    document.getElementById('step-by-step-mode').style.display = 'none';
  };

  window.startTimer = function() {
    const minutes = parseInt(document.getElementById('timer-input').value) || 5;
    let seconds = minutes * 60;
    stopTimer();
    
    const display = document.getElementById('timer-display');
    timerInterval = setInterval(() => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      if (display) {
        display.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }
      if (--seconds < 0) {
        stopTimer();
        showToast('⏰ Timer finished!', 'warning');
      }
    }, 1000);
  };

  window.stopTimer = function() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };

  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.innerHTML = `
      <div style="position: fixed; top: 100px; right: 20px; background: #10b981; color: white; padding: 1rem 1.5rem; border-radius: 10px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 10000;">
        ${message}
      </div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  loadRecipesForCooking();
}

function initNewsletter() {
  const newsletterForm = document.querySelector('.newsletter-form');
  if (!newsletterForm) return;
  
  newsletterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const button = newsletterForm.querySelector('.submit-button');
    const originalContent = button.innerHTML;
    button.innerHTML = '<span>✓ Subscribed!</span>';
    button.style.background = '#10b981';
    setTimeout(() => {
      button.innerHTML = originalContent;
      button.style.background = 'white';
      newsletterForm.reset();
    }, 2500);
  });
}

window.logout = function(e) {
  e.preventDefault();
  
  const toast = document.createElement('div');
  toast.innerHTML = `
    <div style="position: fixed; top: 100px; right: 20px; background: #ef4444; color: white; padding: 1.5rem 2rem; border-radius: 15px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); z-index: 10000; animation: slideInRight 0.5s ease;">
      <h4 style="margin-bottom: 0.5rem;">👋 Logged Out</h4>
      <p>You've been successfully logged out.</p>
    </div>
  `;
  document.body.appendChild(toast);
  
  localStorage.removeItem('userEmail');
  localStorage.removeItem('userData');
  
  setTimeout(() => {
    window.location.href = 'index.html';
  }, 1500);
};

async function submitComment(event, userEmail) {
  event.preventDefault();
  
  const commentInput = document.getElementById('comment-input');
  const comment = commentInput.value.trim();
  
  if (!comment) return;
  
  const submitBtn = event.target.querySelector('button[type="submit"]');
  const originalText = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span>Posting...</span>';
  
  try {
    const response = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipe_id: modal.currentRecipeId,
        user_email: userEmail,
        comment: comment
      })
    });
    
    if (response.ok) {
      commentInput.value = '';
      modal.loadComments();
      
      const successMsg = document.createElement('div');
      successMsg.innerHTML = `
        <div style="position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #10b981; color: white; padding: 1rem 2rem; border-radius: 10px; z-index: 10001;">
          ✓ Comment posted!
        </div>
      `;
      document.body.appendChild(successMsg);
      setTimeout(() => successMsg.remove(), 3000);
    } else {
      const errorData = await response.json();
      alert(errorData.error || 'Failed to post comment');
    }
  } catch (error) {
    alert('Error posting comment. Please try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalText;
  }
}

let modal;

document.addEventListener('DOMContentLoaded', () => {
  initAuthState();
  
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.getAttribute('href') === currentPage);
  });
  
  initMobileFeatures();
  initLoader();
  initNavigation();
  new ParticleSystem();
  initFormEnhancements();
  
  modal = new Modal();
  
  const typedText = document.querySelector('.typed-text');
  if (typedText) {
    new Typewriter(typedText, [
      'DormDelights',
      'Budget-Friendly',
      'Dorm-Ready',
      'Quick & Easy',
      'Student Meals'
    ], 120);
  }
  
  const carousel = document.querySelector('.carousel-container');
  if (carousel) {
    loadFeaturedRecipes();
    new Carousel(carousel);
  }
  
  document.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('click', () => {
      const filter = card.dataset.filter;
      if (filter) window.location.href = `recipes.html?${filter}`;
    });
    
    card.addEventListener('mousedown', (e) => {
      if (e.button === 0) createRipple(e, card);
    });
  });
  
  if (document.getElementById('search-input')) {
    initSearch();
  }
  
  if (currentPage === 'recipes.html' || window.location.pathname.includes('recipes')) {
    buildFilterUI();
    initFilters();
    loadRecipes(window.location.search);
  }
  
  if (window.location.pathname.includes('favorites.html')) {
    loadUserFavorites();
  }
  
  initRecipeAddForm();
  initLoginForm();
  initCookingMode();
  initNewsletter();
  
  const style = document.createElement('style');
  style.textContent = `
    .spin { animation: spin 1s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
  `;
  document.head.appendChild(style);
});