import express from 'express';
import session from 'express-session';
import bodyParser from 'body-parser';
import { Sequelize, DataTypes } from 'sequelize';
import path from 'path';
import { fileURLToPath } from 'url';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: 'database.sqlite',
    logging: false
});


const Role = sequelize.define('Role', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    }
});

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    login: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    roleId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        references: {
            model: Role,
            key: 'id',
        }
    }
});

const Country = sequelize.define('Country', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    }
}, {
    timestamps: false
});

const Material = sequelize.define('Material', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
    }
}, {
    timestamps: false 
});

const Product = sequelize.define('Product', {
    name: { type: DataTypes.STRING, allowNull: false },
    price: { type: DataTypes.FLOAT, allowNull: false },
    description: { type: DataTypes.TEXT },
    image: { type: DataTypes.STRING }
});

const Category = sequelize.define('Category', {
    name: { type: DataTypes.STRING, allowNull: false },
});

const Supplier = sequelize.define('Supplier', {
    name: { type: DataTypes.STRING, allowNull: false },
    contact: { type: DataTypes.STRING },
});

const Cart = sequelize.define('Cart', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    quantity: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    }
});


Role.hasMany(User, { foreignKey: 'roleId' });
User.belongsTo(Role, { foreignKey: 'roleId' });

Product.belongsTo(Category, { foreignKey: 'categoryId' });
Product.belongsTo(Supplier, { foreignKey: 'supplierId' });
Product.belongsTo(Country, { foreignKey: 'countryId' });
Product.belongsTo(Material, { foreignKey: 'materialId' });

Category.hasMany(Product, { foreignKey: 'categoryId' });
Supplier.hasMany(Product, { foreignKey: 'supplierId' });
Country.hasMany(Product, { foreignKey: 'countryId' });
Material.hasMany(Product, { foreignKey: 'materialId' });

User.hasMany(Cart, { foreignKey: 'userId' });
Cart.belongsTo(User, { foreignKey: 'userId' });
Product.hasMany(Cart, { foreignKey: 'productId' });
Cart.belongsTo(Product, { foreignKey: 'productId' });

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(
    session({
        secret: 'secret-key',
        resave: false,
        saveUninitialized: false,
        cookie: { secure: false }
    })
);

app.use(express.static(path.join(__dirname, 'views')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));


function isAuthenticated(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/main');
    }
}

function hasRole(roleName) {
    return async (req, res, next) => {
        if (!req.session.user) {
            return res.redirect('/login');
        }

        try {
            const user = await User.findByPk(req.session.user.id, {
                include: Role
            });

            if (user && user.Role && user.Role.name === roleName) {
                next();
            } else {
                res.status(403).send('Доступ запрещен');
            }
        } catch (error) {
            console.error('Ошибка в hasRole middleware:', error);
            res.status(500).send('Ошибка сервера');
        }
    };
}


async function initializeData() {
    try {
        await Role.findOrCreate({
            where: { name: 'Пользователь' },
            defaults: { id: 1 }
        });
        await Role.findOrCreate({
            where: { name: 'Администратор' },
            defaults: { id: 2 }
        });

   
        const countries = [
            'Россия', 'Италия', 'Франция', 'Германия', 'Беларусь'
        ];
        for (const countryName of countries) {
            await Country.findOrCreate({
                where: { name: countryName }
            });
        }

      
        const materials = [
            'Гранит', 'Мрамор', 'Дерево', 'Винил', 'Акрил', 'Металл'
        ];
        for (const materialName of materials) {
            await Material.findOrCreate({
                where: { name: materialName }
            });
        }

        const adminUser = await User.findOrCreate({
            where: { login: 'admin' },
            defaults: {
                password: 'admin',
                roleId: 2
            }
        });

        const categoryCount = await Category.count();
        if (categoryCount === 0) {
            const category1 = await Category.create({ name: 'Напольные покрытия' });
            const category2 = await Category.create({ name: 'Обои' });

            const supplier1 = await Supplier.create({ name: 'LabArte', contact: 'LabArte@mail.ru' });
            const supplier2 = await Supplier.create({ name: 'Aura', contact: 'aura@mail.ru' });

          
            const russia = await Country.findOne({ where: { name: 'Россия' } });
            const italy = await Country.findOne({ where: { name: 'Италия' } });
            const germany = await Country.findOne({ where: { name: 'Германия' } });
            
            const wood = await Material.findOne({ where: { name: 'Дерево' } });
            const vinyl = await Material.findOne({ where: { name: 'Винил' } });
            const acrylic = await Material.findOne({ where: { name: 'Акрил' } });

            await Product.create({
                name: 'Паркет',
                price: 120000.00,
                description: 'Качественный паркет из натурального дерева',
                categoryId: category1.id,
                supplierId: supplier1.id,
                countryId: russia.id,
                materialId: wood.id
            });
            await Product.create({
                name: 'Линолеум',
                price: 79999.00,
                description: 'Прочный и влагостойкий линолеум',
                categoryId: category1.id,
                supplierId: supplier1.id,
                countryId: germany.id,
                materialId: vinyl.id
            });
            await Product.create({
                name: 'Фото-обои',
                price: 199999.99,
                description: 'Эксклюзивные фото-обои с уникальным дизайном',
                categoryId: category2.id,
                supplierId: supplier2.id,
                countryId: italy.id,
                materialId: acrylic.id
            });
        }

        console.log('Данные инициализированы');
    } catch (error) {
        console.error('Ошибка при инициализации данных:', error);
    }
}

sequelize.sync({ force: true })
    .then(() => {
        console.log('База данных синхронизирована');
        return initializeData();
    })
    .catch(error => {
        console.error('Ошибка синхронизации БД:', error);
    });


app.get('/', (req, res) => {
    if (req.session.user) {
        if (req.session.user.role === 'Администратор') {
            res.redirect('/admin');
        } else {
            res.redirect('/catalog');
        }
    } else {
        res.redirect('/login');
    }
});

app.get('/register', async (req, res) => {
    try {
        if (req.session.user) {
            return res.redirect('/');
        }

        const roles = await Role.findAll();
        res.render('register', { roles });
    } catch (error) {
        console.error('Ошибка при загрузке ролей:', error);
        res.status(500).send('Ошибка сервера');
    }
});

app.post('/register', async (req, res) => {
    const { login, password, roleId } = req.body;

    if (!login || !password || !roleId) {
        return res.status(400).send('Все поля обязательны для заполнения');
    }

    try {
        const role = await Role.findByPk(roleId);
        if (!role) {
            return res.status(400).send('Выбранная роль не существует');
        }

        const user = await User.create({
            login: login.trim(),
            password: password,
            roleId: parseInt(roleId)
        });

        console.log('Пользователь зарегистрирован:', user.login, 'Роль:', role.name);
        res.redirect('/login');
    } catch (error) {
        console.error('Ошибка регистрации:', error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).send('Пользователь с таким логином уже существует');
        }

        res.status(500).send('Ошибка регистрации');
    }
});

app.get('/main', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('main');
});

app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('login');
});

app.post('/login', async (req, res) => {
    const { login, password } = req.body;

    if (!login || !password) {
        return res.status(400).send('Логин и пароль обязательны');
    }

    try {
        const user = await User.findOne({
            where: {
                login: login.trim(),
                password: password
            },
            include: Role
        });

        if (user) {
            req.session.user = {
                id: user.id,
                login: user.login,
                role: user.Role.name
            };

            console.log('Пользователь вошел:', req.session.user);

            if (user.Role.name === 'Администратор') {
                res.redirect('/admin');
            } else {
                res.redirect('/catalog');
            }
        } else {
            res.status(401).send('Неверный логин или пароль');
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        res.status(500).send('Ошибка сервера');
    }
});


app.get('/catalog', isAuthenticated, async (req, res) => {
    try {
        const products = await Product.findAll({
            include: [Category, Supplier, Country, Material],
        });

        const cartItems = await Cart.findAll({
            where: { userId: req.session.user.id },
            include: [Product]
        });

        res.render('catalog', {
            user: req.session.user,
            products,
            cartItems,
            cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0)
        });
    } catch (error) {
        console.error('Ошибка загрузки каталога:', error);
        res.status(500).send('Ошибка сервера');
    }
});

app.post('/add-to-cart/:productId', isAuthenticated, async (req, res) => {
    try {
        const productId = req.params.productId;
        const userId = req.session.user.id;

        const existingCartItem = await Cart.findOne({
            where: { userId, productId }
        });

        if (existingCartItem) {
            await existingCartItem.update({
                quantity: existingCartItem.quantity + 1
            });
        } else {
            await Cart.create({
                userId,
                productId,
                quantity: 1
            });
        }

        res.redirect('/catalog');
    } catch (error) {
        console.error('Ошибка добавления в корзину:', error);
        res.status(500).send('Ошибка сервера');
    }
});

app.post('/remove-from-cart/:cartId', isAuthenticated, async (req, res) => {
    try {
        const cartId = req.params.cartId;
        await Cart.destroy({
            where: { id: cartId, userId: req.session.user.id }
        });
        res.redirect('/catalog');
    } catch (error) {
        console.error('Ошибка удаления из корзины:', error);
        res.status(500).send('Ошибка сервера');
    }
});

app.post('/update-cart/:cartId', isAuthenticated, async (req, res) => {
    try {
        const cartId = req.params.cartId;
        const { quantity } = req.body;

        if (quantity > 0) {
            await Cart.update(
                { quantity: parseInt(quantity) },
                { where: { id: cartId, userId: req.session.user.id } }
            );
        } else {
            await Cart.destroy({
                where: { id: cartId, userId: req.session.user.id }
            });
        }

        res.redirect('/catalog');
    } catch (error) {
        console.error('Ошибка обновления корзины:', error);
        res.status(500).send('Ошибка сервера');
    }
});


app.get('/admin', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const products = await Product.findAll({
            include: [Category, Supplier, Country, Material],
        });

        res.render('admin', {
            user: req.session.user,
            products
        });
    } catch (error) {
        console.error('Ошибка загрузки админ-панели:', error);
        res.status(500).send('Ошибка сервера');
    }
});


app.get('/admin/products', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const products = await Product.findAll({
            include: [Category, Supplier, Country, Material],
        });

        res.render('index', {
            user: req.session.user,
            products
        });
    } catch (error) {
        console.error('Ошибка загрузки страницы товаров:', error);
        res.status(500).send('Ошибка сервера');
    }
});

app.get('/admin/add-product', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const categories = await Category.findAll();
        const suppliers = await Supplier.findAll();
        const countries = await Country.findAll();
        const materials = await Material.findAll();
        
        res.render('add-product', {
            user: req.session.user,
            categories,
            suppliers,
            countries,
            materials
        });
    } catch (error) {
        console.error('Error fetching data for add product:', error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/admin/add-category', isAuthenticated, hasRole('Администратор'), (req, res) => {
    res.render('add-category', { user: req.session.user });
});

app.get('/admin/add-supplier', isAuthenticated, hasRole('Администратор'), (req, res) => {
    res.render('add-supplier', { user: req.session.user });
});

app.get('/admin/edit-product/:id', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const productId = req.params.id;
        const product = await Product.findByPk(productId, {
            include: [Category, Supplier, Country, Material],
        });
        const categories = await Category.findAll();
        const suppliers = await Supplier.findAll();
        const countries = await Country.findAll();
        const materials = await Material.findAll();
        
        res.render('edit-product', {
            user: req.session.user,
            product,
            categories,
            suppliers,
            countries,
            materials
        });
    } catch (error) {
        console.error('Error fetching product for edit:', error);
        res.status(500).send('Internal Server Error');
    }
});

app.post('/admin/add-category', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    const { name } = req.body;
    if (name) {
        await Category.create({ name });
    }
    res.redirect('/admin/products');
});

app.post('/admin/add-supplier', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    const { name, contact } = req.body;
    if (name) {
        await Supplier.create({ name, contact });
    }
    res.redirect('/admin/products');
});


app.post('/admin/add-product', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    const { name, price, description, categoryId, supplierId, countryId, materialId } = req.body;
    if (name && price && categoryId && supplierId && countryId && materialId) {
        try {
            await Product.create({
                name,
                price,
                description,
                categoryId: categoryId,
                supplierId: supplierId,
                countryId: countryId,
                materialId: materialId
            });
            res.redirect('/admin/products');
        } catch (error) {
            console.error('Error adding product:', error);
            res.status(500).send('Internal Server Error');
        }
    } else {
        res.status(400).send('Все поля обязательны для заполнения');
    }
});

app.post('/admin/delete-product/:id', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const productId = req.params.id;
        await Product.destroy({
            where: { id: productId },
        });
        res.redirect('/admin/products');
    } catch (error) {
        console.error('Error deleting product:', error);
        res.status(500).send('Internal Server Error');
    }
});


app.post('/admin/edit-product/:id', isAuthenticated, hasRole('Администратор'), async (req, res) => {
    try {
        const productId = req.params.id;
        const { name, price, description, categoryId, supplierId, countryId, materialId } = req.body;

        await Product.update(
            { 
                name, 
                price, 
                description, 
                categoryId: categoryId, 
                supplierId: supplierId,
                countryId: countryId,
                materialId: materialId 
            },
            { where: { id: productId } }
        );

        res.redirect('/admin/products');
    } catch (error) {
        console.error('Error updating product:', error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/error', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('error');
});

app.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.log('Ошибка при выходе:', err);
        }
        res.redirect('/login');
    });
});


app.listen(3000, () => {
    console.log('Сервер запущен на: http://localhost:3000');
});
