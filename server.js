const express = require('express');
const path = require('path');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

const dbPath = process.env.RENDER_DISK_PATH 
  ? `${process.env.RENDER_DISK_PATH}/recipes.db` 
  : 'recipes.db';
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      cook_time INTEGER,
      ingredients TEXT,
      instructions TEXT,
      dietary_tags TEXT,
      equipment_tags TEXT,
      image_path TEXT,
      user_email TEXT,
      avg_rating REAL DEFAULT 0,
      total_reviews INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS favorites (
      user_email TEXT,
      recipe_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_email, recipe_id),
      FOREIGN KEY(recipe_id) REFERENCES recipes(id)
    )
  `);
  
  db.run(`
    CREATE TABLE IF NOT EXISTS ratings (
      id TEXT PRIMARY KEY,
      recipe_id TEXT,
      user_email TEXT,
      rating INTEGER CHECK(rating >= 1 AND rating <= 5),
      review TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(recipe_id) REFERENCES recipes(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      recipe_id TEXT,
      user_email TEXT,
      comment TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(recipe_id) REFERENCES recipes(id)
    )
  `);
});

db.get('SELECT id FROM recipes WHERE id = ?', ['example-001'], (err, row) => {
    if (err) {
      return;
    }
    
    if (!row) {
      const exampleRecipe = {
        id: 'example-001',
        title: 'Microwave Mug Cake',
        cook_time: 5,
        ingredients: '4 tbsp all-purpose flour\n2 tbsp sugar\n2 tbsp cocoa powder\n1/4 tsp baking powder\n3 tbsp milk\n2 tbsp vegetable oil\n1/4 tsp vanilla extract\nChocolate chips (optional)',
        instructions: 'Mix dry ingredients in a large mug\nAdd milk, oil, and vanilla extract\nStir until smooth and no lumps remain\nAdd chocolate chips if using\nMicrowave on high for 90 seconds\nLet cool for 1 minute before eating',
        dietary_tags: 'Vegetarian',
        equipment_tags: 'Microwave,No Equipment',
        image_path: 'https://picsum.photos/400/300?random=42',
        user_email: 'system@dormdelights.com'
      };

      db.run(
        `INSERT INTO recipes (id, title, cook_time, ingredients, instructions, dietary_tags, equipment_tags, image_path, user_email) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [exampleRecipe.id, exampleRecipe.title, exampleRecipe.cook_time, 
         exampleRecipe.ingredients, exampleRecipe.instructions, 
         exampleRecipe.dietary_tags, exampleRecipe.equipment_tags, 
         exampleRecipe.image_path, exampleRecipe.user_email],
        function(err) {
          if (err) {
          }
        }
      );
    }
  });

const storage = multer.diskStorage({
  destination: 'public/images/',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, uuidv4() + ext);
  }
});

const upload = multer({ storage });

app.get('/api/search', (req, res) => {
  const { q } = req.query;
  if (!q || q.trim() === '') return res.json([]);
  
  const searchTerm = `%${q.toLowerCase()}%`;
  
  db.all(`
    SELECT * FROM recipes 
    WHERE LOWER(title) LIKE ? 
    OR LOWER(ingredients) LIKE ?
    OR LOWER(dietary_tags) LIKE ?
    OR LOWER(equipment_tags) LIKE ?
  `, [searchTerm, searchTerm, searchTerm, searchTerm], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/recipes', (req, res) => {
  let query = 'SELECT * FROM recipes WHERE 1=1';
  const params = [];
  
  if (req.query.cook_time) {
    query += ' AND cook_time <= ?';
    params.push(req.query.cook_time);
  }
  
  if (req.query.dietary_tags) {
    const tags = req.query.dietary_tags.split(',');
    tags.forEach(tag => {
      query += ' AND dietary_tags LIKE ?';
      params.push(`%${tag}%`);
    });
  }
  
  if (req.query.equipment_tags) {
    const tags = req.query.equipment_tags.split(',');
    tags.forEach(tag => {
      query += ' AND equipment_tags LIKE ?';
      params.push(`%${tag}%`);
    });
  }
  
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/recipes/:id', (req, res) => {
  db.get('SELECT * FROM recipes WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Recipe not found' });
    res.json(row);
  });
});

app.post('/api/recipes', upload.single('image'), async (req, res) => {
  try {
    const id = uuidv4();
    const { title, cook_time, ingredients, instructions, dietary_tags, equipment_tags, user_email } = req.body;
    
    let image_path = null;
    if (req.file) {
      const outputPath = `public/images/resized-${req.file.filename}`;
      await sharp(req.file.path)
        .resize(800, 600, { fit: 'cover' })
        .jpeg({ quality: 85 })
        .toFile(outputPath);
      
      fs.unlinkSync(req.file.path);
      image_path = `images/resized-${req.file.filename}`;
    }
    
    db.run(
      `INSERT INTO recipes (id, title, cook_time, ingredients, instructions, dietary_tags, equipment_tags, image_path, user_email) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, title, cook_time, ingredients, instructions, dietary_tags || '', equipment_tags || '', image_path, user_email || ''],
      function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (email && password) {
    res.json({ email });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

app.post('/api/favorites', (req, res) => {
  const { user_email, recipe_id } = req.body;
  db.run('INSERT OR IGNORE INTO favorites (user_email, recipe_id) VALUES (?, ?)',
    [user_email, recipe_id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    }
  );
});

app.delete('/api/favorites/:user_email/:recipe_id', (req, res) => {
  const { user_email, recipe_id } = req.params;
  db.run('DELETE FROM favorites WHERE user_email = ? AND recipe_id = ?',
    [user_email, recipe_id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    }
  );
});

app.get('/api/favorites/:user_email', (req, res) => {
  const { user_email } = req.params;
  db.all(`
    SELECT DISTINCT r.* FROM recipes r
    JOIN favorites f ON r.id = f.recipe_id
    WHERE f.user_email = ?
    ORDER BY f.created_at DESC
  `, [user_email], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/ratings', (req, res) => {
  const { recipe_id, user_email, rating, review } = req.body;
  const id = uuidv4();
  
  db.run(
    'INSERT INTO ratings (id, recipe_id, user_email, rating, review) VALUES (?, ?, ?, ?, ?)',
    [id, recipe_id, user_email, rating, review || ''],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      
      db.get(`
        SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews 
        FROM ratings WHERE recipe_id = ?
      `, [recipe_id], (err, result) => {
        if (!err && result) {
          db.run('UPDATE recipes SET avg_rating = ?, total_reviews = ? WHERE id = ?',
            [result.avg_rating, result.total_reviews, recipe_id]);
        }
      });
      
      res.json({ success: true });
    }
  );
});

app.get('/api/ratings/:recipe_id', (req, res) => {
  db.all(`
    SELECT * FROM ratings 
    WHERE recipe_id = ?
    ORDER BY created_at DESC
    LIMIT 10
  `, [req.params.recipe_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/comments/:recipe_id', (req, res) => {
  db.all(`
    SELECT c.*, SUBSTR(c.user_email, 1, INSTR(c.user_email, '@') - 1) as username 
    FROM comments c
    WHERE c.recipe_id = ?
    ORDER BY c.created_at DESC
  `, [req.params.recipe_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/comments', (req, res) => {
  const { recipe_id, user_email, comment } = req.body;
  if (!user_email) {
    return res.status(401).json({ error: 'Must be logged in to comment' });
  }
  if (!comment || comment.trim().length < 3) {
    return res.status(400).json({ error: 'Comment must be at least 3 characters' });
  }
  
  const id = uuidv4();
  db.run(
    'INSERT INTO comments (id, recipe_id, user_email, comment) VALUES (?, ?, ?, ?)',
    [id, recipe_id, user_email, comment.trim()],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ 
        success: true, 
        id,
        created_at: new Date().toISOString()
      });
    }
  );
});

app.listen(PORT, () => {
});